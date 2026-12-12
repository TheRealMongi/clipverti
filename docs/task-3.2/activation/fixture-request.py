"""Single fixed-fixture setup or cleanup; never print private header/session values."""
import argparse,json,os,sys,datetime,urllib.request,urllib.error
from pathlib import Path
parser=argparse.ArgumentParser();parser.add_argument('action',choices=['setup','cleanup']);args=parser.parse_args()
root=Path(__file__).resolve().parents[3];private=json.loads((root/'.cache/task-3.2-activation/fixture-private.json').read_text());base=root/'docs/task-3.2/activation'
intent=base/(args.action+'-intent.json')
fd=os.open(intent,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
with os.fdopen(fd,'w') as f:json.dump({'action':args.action,'fixtureUserId':private['userId'],'startedUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'attempt':1},f)
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs):return None
body={'action':args.action}
if args.action=='setup':body['sessionToken']=private['sessionToken']
request=urllib.request.Request('https://clipverti-web-preview.sandiledlmn.workers.dev/_task32_upload_proof',data=json.dumps(body).encode(),headers={'Content-Type':'application/json','X-Upload-Proof':private['proofToken']},method='POST')
try:
 with urllib.request.build_opener(NoRedirect()).open(request,timeout=45) as response:
  status=response.status;value=json.loads(response.read(4096))
 if args.action=='setup':passed=status==200 and value=={'created':True,'userId':private['userId']}
 else:passed=status==200 and value.get('cleaned') is True and value.get('remaining')=={'users':0,'sessions':0,'uploads':0}
 receipt={'action':args.action,'status':status,'passed':passed,'fixtureUserId':private['userId']}
 if args.action=='cleanup':receipt.update({'aborted':value.get('aborted'),'remaining':value.get('remaining')})
except Exception as error:
 receipt={'action':args.action,'passed':False,'errorType':type(error).__name__,'status':getattr(error,'code',None),'outcome':'uncertain; no automatic replay'}
(base/(args.action+'-result.json')).write_text(json.dumps(receipt,indent=2)+'\n');print(json.dumps(receipt))
raise SystemExit(0 if receipt['passed'] else 1)
