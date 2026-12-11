"""Bounded GET-only rollout probe; no authentication, cookie jar or provider call."""
import hashlib,json,sys,urllib.request
from pathlib import Path

root=Path(__file__).resolve().parents[3]
environment=sys.argv[1]
bases={'preview':'https://clipverti-web-preview.sandiledlmn.workers.dev','production':'https://app.clipverti.com'}
base=bases[environment]
paths=['/api/health','/login','/manifest.webmanifest','/offline','/sw.js','/icons/icon-192.png','/icons/icon-512.png','/api/auth/session','/api/account']
results=[]
for path in paths:
    request=urllib.request.Request(base+path,headers={'User-Agent':'Clipverti-owner-approved-rollout-check/1.0','Accept':'*/*'})
    try:
        with urllib.request.urlopen(request,timeout=35) as r:
            status=r.status;headers=dict(r.headers);body=r.read();final=r.url
    except urllib.error.HTTPError as e:
        status=e.code;headers=dict(e.headers);body=e.read();final=e.url
    record={'path':path,'status':status,'finalUrl':final,'bytes':len(body),'sha256':hashlib.sha256(body).hexdigest()}
    text=body.decode('utf8',errors='replace')
    if path=='/api/health':
        record['passed']=status==200 and json.loads(body)=={'service':'clipverti-web','configuration':'valid'} and headers.get('Cache-Control','').lower()=='no-store'
    elif path=='/login':record['passed']=status==200 and 'Clipverti' in text and 'Continue with Google' in text and 'Email address' in text and 'lang="en"' in text
    elif path=='/manifest.webmanifest':
        m=json.loads(body);record['passed']=status==200 and m['name']=='Clipverti' and m['lang']=='en' and m['display']=='standalone' and any('maskable' in i.get('purpose','') for i in m['icons'])
    elif path=='/sw.js':record['passed']=status==200 and body==(root/'apps/web/public/sw.js').read_bytes()
    elif path=='/offline':record['passed']=status==200 and 'lang="en"' in text and 'Clipverti' in text and final==base+'/offline'
    elif path.startswith('/icons/'):record['passed']=status==200 and body.startswith(b'\x89PNG\r\n\x1a\n')
    else:record['passed']=status==401 and 'no-store' in headers.get('Cache-Control','').lower()
    results.append(record)
    if not record['passed']:break
passed=len(results)==len(paths) and all(r['passed'] for r in results)
result={'environment':environment,'baseUrl':base,'passed':passed,'requests':results,'method':'GET only, verified TLS, descriptive user agent, isolated unauthenticated requests'}
(root/f'docs/deployments/task-2.15/{environment}-hosted-checks.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result))
if not passed:raise SystemExit(1)
