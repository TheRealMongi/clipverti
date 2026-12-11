"""Production readiness/security smoke tests; no valid email request is sent."""
import datetime
import json
from pathlib import Path
import urllib.error
import urllib.request

base = 'https://app.clipverti.com'
rows = []
def check(name, path, expected, method='GET', data=None, origin=base, cookie=None, redirect=None):
    headers={'User-Agent':'Clipverti-Deployment-Check/0.1 (+https://clipverti.com)'}
    if origin is not None: headers['Origin']=origin
    if data is not None: headers['Content-Type']='application/json'
    if cookie: headers['Cookie']=cookie
    req=urllib.request.Request(base+path,method=method,headers=headers,
        data=json.dumps(data).encode() if data is not None else None)
    try: response=urllib.request.urlopen(req,timeout=30)
    except urllib.error.HTTPError as error: response=error
    with response:
        status=response.status; body=response.read().decode(); h=dict(response.headers)
        final=response.geturl()
    no_store=h.get('Cache-Control',h.get('cache-control'))=='no-store'
    passed=status==expected and final==base+(redirect or path)
    if path.startswith('/api/'): passed=passed and no_store
    rows.append({'name':name,'status':status,'expected':expected,'passed':passed,
                 'finalUrl':final,'apiNoStore':no_store if path.startswith('/api/') else None})
    save()
    if not passed: raise SystemExit('Production check failed: '+name)
    return body,h

def save():
    Path('docs/task-2.5/hosted/production-checks.json').write_text(json.dumps({
        'checkedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'origin':base,'checks':rows,'emailsSent':0,'automaticRetries':0,
        'tlsValidation':'default verified HTTPS',
        'passed':bool(rows) and all(r['passed'] for r in rows)},indent=2)+'\n')
body,_=check('health','/api/health',200)
assert json.loads(body)=={'service':'clipverti-web','configuration':'valid'}
check('login','/login',200)
check('root redirects to login','/',200,redirect='/login')
check('unauthenticated session','/api/auth/session',401)
check('random cookie rejected against live D1','/api/auth/session',401,
      cookie='__Host-clipverti_session='+'0'*64)
check('method rejection','/api/auth/verify',405)
check('missing origin rejection','/api/auth/request',403,method='POST',data={'email':'invalid'},origin=None)
check('foreign origin rejection','/api/auth/request',403,method='POST',data={'email':'invalid'},origin='https://untrusted.example')
check('invalid email rejection','/api/auth/request',400,method='POST',data={'email':'invalid'})
check('unknown challenge rejected against live D1','/api/auth/verify',400,method='POST',
      data={'challenge':'0'*64,'code':'000000'})
check('unauthenticated logout safe','/api/auth/logout',200,method='POST',data={})
print(json.dumps({'passed':True,'checksPassed':len(rows),'emailsSent':0}))
