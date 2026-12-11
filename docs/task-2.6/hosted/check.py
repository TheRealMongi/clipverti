"""Hosted Google preflight. No Google token exchange, emails or secret output."""
import http.cookiejar
import json
from pathlib import Path
import sys
import urllib.error
import urllib.parse
import urllib.request

name=sys.argv[1]
if name not in ('preview','production'):
    raise SystemExit('Choose preview or production')
root=Path(__file__).resolve().parents[3]
origin='https://clipverti-web-preview.sandiledlmn.workers.dev' if name=='preview' else 'https://app.clipverti.com'
credentials=json.loads((root/'.cache/task-2.6-secrets'/f'{name}.json').read_text())
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args): return None
jar=http.cookiejar.CookieJar()
opener=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar),NoRedirect())
def request(path,body=None,extra=None):
    headers={'User-Agent':'Clipverti-Deployment-Check/0.1 (+https://clipverti.com)'}
    if body is not None: headers.update({'Content-Type':'application/json','Origin':origin})
    headers.update(extra or {})
    req=urllib.request.Request(origin+path,data=json.dumps(body).encode() if body is not None else None,headers=headers)
    try: res=opener.open(req,timeout=30)
    except urllib.error.HTTPError as error: res=error
    return res.status,res.headers,res.read()
checks=[]
def check(condition,label):
    if not condition: raise SystemExit('Failed check: '+label)
    checks.append(label)
status,headers,body=request('/login')
check(status==200 and b'Continue with Google' in body,'Google choice rendered')
check(b'Email me a sign-in code' in body,'Email choice preserved')
status,headers,body=request('/api/auth/google/start',{'intent':'signin'},{'Origin':'https://other.example'})
check(status==403,'Cross-origin start rejected')
status,headers,body=request('/api/auth/google/start',{'intent':'signin'})
check(status==200,'Google start succeeded')
check(headers.get('Cache-Control')=='no-store','Start is not cached')
cookie=headers.get('Set-Cookie','')
check(all(flag in cookie for flag in ('__Host-','Secure','HttpOnly','SameSite=Lax','Path=/','Max-Age=300')),'State cookie flags')
url=urllib.parse.urlparse(json.loads(body)['authorizationUrl']); params=urllib.parse.parse_qs(url.query)
check(url.scheme=='https' and url.netloc=='accounts.google.com' and url.path=='/o/oauth2/v2/auth','Fixed Google authorization endpoint')
check(params['client_id']==[credentials['GOOGLE_CLIENT_ID']],'Correct environment client')
check(params['redirect_uri']==[origin+'/api/auth/google/callback'],'Exact callback')
check(params['scope']==['openid email'],'Minimum scopes')
check(params['code_challenge_method']==['S256'] and bool(params['nonce'][0]),'PKCE and nonce supplied')
callback='/api/auth/google/callback?'+urllib.parse.urlencode({'state':params['state'][0],'error':'access_denied'})
status,headers,body=request(callback)
check(status==303 and headers.get('Location')==origin+'/login?google=cancelled','Cancellation safe redirect')
check('Max-Age=0' in headers.get('Set-Cookie',''),'State cookie cleared')
status,headers,body=request(callback)
check(status==303 and headers.get('Location')==origin+'/login?google=failed','Replay rejected')
status,headers,body=request('/api/auth/google/status')
check(status==401,'Connected status requires session')
status,headers,body=request('/api/auth/session')
check(status==401,'Existing session endpoint preserved')
receipt={'environment':name,'passed':True,'checks':checks,'emailsSent':0,'googleTokenExchanges':0,'liveGoogleSignInVerified':False}
(root/'docs/task-2.6/hosted'/f'{name}-checks.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps({'environment':name,'passed':True,'checks':len(checks),'emailsSent':0,'googleTokenExchanges':0}))
