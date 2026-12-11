"""Local-only native Worker check; synthetic fixtures, no Cloudflare API calls."""
import json
from pathlib import Path
import subprocess
import urllib.error
import urllib.request
origin='http://127.0.0.1:8787'
root=Path(__file__).resolve().parents[2]
checks=[]
def check(condition,label):
    if not condition:raise SystemExit('Failed local check: '+label)
    checks.append(label)
def request(path,method='GET',cookie='',body=None):
    headers={'Cookie':cookie,'Origin':origin,'Content-Type':'application/json'}
    req=urllib.request.Request(origin+path,method=method,headers=headers,data=None if body is None else json.dumps(body).encode())
    try:res=urllib.request.urlopen(req,timeout=30)
    except urllib.error.HTTPError as error:res=error
    data=res.read()
    try:value=json.loads(data)
    except json.JSONDecodeError:value={}
    return res.status,res.headers,value
cookie_a='__Host-clipverti_session='+'1'*64
cookie_b='__Host-clipverti_session='+'2'*64
status,_,body=request('/api/account',cookie=cookie_a)
check(status==200 and body.get('state')=='active' and body.get('email')=='task28-native-a@example.invalid','Native account authentication')
status,_,_=request('/api/account','DELETE',cookie_a,{'confirmation':'wrong'})
check(status==400,'Native typed confirmation enforced')
status,headers,body=request('/api/account?userId=task28-native-b','DELETE',cookie_a,{'confirmation':'DELETE'})
check(status==202 and body=={'state':'deleting','retryable':False},'Durable intent only for signed-in owner')
resume=headers.get('Set-Cookie','')
check('__Host-clipverti_deletion=' in resume and 'HttpOnly' in resume,'Secure continuation issued outside JSON')
status,_,_=request('/api/auth/session',cookie=cookie_a)
check(status==401,'Pending account access frozen')
# No browser/continuation DELETE runs; use the native scheduled handler instead.
status,_,_=request('/__scheduled')
check(status==200,'Native scheduled handler invoked')
status,_,body=request('/api/account',cookie=resume)
check(status==200 and body.get('state')=='complete','Scheduled cleanup completes without browser')
status,_,_=request('/api/auth/session',cookie=cookie_a)
check(status==401,'Deleted account session invalid')
status,_,body=request('/api/account',cookie=cookie_b)
check(status==200 and body.get('state')=='active' and body.get('email')=='task28-native-b@example.invalid','Other account preserved')
status,_,body=request('/api/account','DELETE',resume,{'confirmation':'DELETE'})
check(status==200 and body.get('state')=='complete','Completed retry remains idempotent')
# Same local bindings/persistence as the running Worker. Never use --remote.
args=['pnpm','exec','wrangler','d1','execute','clipverti-local','--local','--persist-to','../../.cache/task-2.8-local/state','--command',"SELECT (SELECT COUNT(*) FROM User WHERE id='task28-native-a') AS a_users,(SELECT COUNT(*) FROM User WHERE id='task28-native-b') AS b_users,(SELECT COUNT(*) FROM ConsentArchive WHERE id='task28-consent-a' AND user_id='task28-native-a' AND project_id='task28-project-a' AND wording_version='task28-fixture-v1') AS archived,(SELECT COUNT(*) FROM ConsentRecord WHERE id='task28-consent-b') AS b_consent",'--json']
result=subprocess.run(args,cwd=root/'apps/web',capture_output=True,text=True,timeout=30)
check(result.returncode==0,'Local native D1 query succeeded')
output=json.loads(result.stdout);row=output[0]['results'][0]
check(row=={'a_users':0,'b_users':1,'archived':1,'b_consent':1},'Native cascade and confirmation archive verified')
receipt={'passed':True,'checks':checks,'databaseAndStorage':'isolated local native bindings','scheduledCleanupVerified':True,'liveResourcesChanged':False,'realAccountsDeleted':0,'nativeObjectReadbackPending':True}
(root/'docs/task-2.8/local-native-checks.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps({'passed':True,'checks':len(checks),'scheduledCleanupVerified':True,'realAccountsDeleted':0}))
