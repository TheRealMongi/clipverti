"""Hosted account-deletion preflight: no credentials, no authenticated DELETE, no job creation."""
import json
from pathlib import Path
import sys
import urllib.error
import urllib.request
name=sys.argv[1]
if name not in ('preview','production'):raise SystemExit('Choose preview or production')
origin='https://clipverti-web-preview.sandiledlmn.workers.dev' if name=='preview' else 'https://app.clipverti.com'
checks=[]
def request(path,method='GET',body=None,request_origin=origin):
 headers={'User-Agent':'Clipverti-Deployment-Check/0.1 (+https://clipverti.com)','Origin':request_origin,'Content-Type':'application/json'}
 req=urllib.request.Request(origin+path,method=method,headers=headers,data=json.dumps(body).encode() if body is not None else None)
 try:res=urllib.request.urlopen(req,timeout=30)
 except urllib.error.HTTPError as error:res=error
 return res.status,res.headers,res.read()
def check(condition,label):
 if not condition:raise SystemExit('Failed hosted preflight: '+label)
 checks.append(label)
status,_,body=request('/account');check(status==200 and b'Account settings' in body,'Account page served')
status,headers,_=request('/api/account');check(status==401,'Unauthenticated account read rejected');check(headers.get('Cache-Control')=='no-store','Account response not cached')
status,_,_=request('/api/account','DELETE',{'confirmation':'DELETE'});check(status==401,'Unauthenticated delete rejected')
status,_,_=request('/api/account','DELETE',{'confirmation':'DELETE'},'https://other.example');check(status==403,'Cross-origin delete rejected')
status,_,_=request('/api/account','DELETE',{'confirmation':'wrong'});check(status==400,'Invalid confirmation rejected')
status,_,_=request('/api/account','POST',{});check(status==405,'Unsupported method rejected')
status,_,_=request('/api/auth/session');check(status==401,'Session endpoint remains protected')
status,_,body=request('/login');check(status==200 and b'Email me a sign-in code' in body and b'Continue with Google' in body,'Existing sign-in options preserved')
status,_,_=request('/__scheduled');check(status==404,'No public scheduled-cleanup trigger')
root=Path(__file__).resolve().parents[3]
receipt={'environment':name,'passed':True,'checks':checks,'authenticatedDeletes':0,'emailsSent':0,'realAccountsDeleted':0}
(root/'docs/task-2.8/hosted'/f'{name}-preflight.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps({'environment':name,'passed':True,'checks':len(checks),'authenticatedDeletes':0}))
