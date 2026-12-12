"""Owner-approved bounded read-only diagnosis; never emit credentials or session hashes."""
import json,os,re,stat,subprocess,urllib.request,urllib.error
from pathlib import Path
root=Path(__file__).resolve().parents[3];base=Path(__file__).resolve().parent;private=root/'.cache/task-3.2-activation'
fixture=json.loads((private/'fixture-private.json').read_text());installed=json.loads((private/'proof-secret.json').read_text());scope=json.loads((base/'proof-scope.json').read_text());user=scope['fixtureUserId']
assert re.fullmatch(r'upload-proof-[a-f0-9-]{36}',user)
assert user==fixture['userId']
result={'readOnly':True,'localNonce':{'sourcesMatch':fixture['proofToken']==installed['UPLOAD_PROOF_TOKEN'],'length':len(fixture['proofToken']),'fixtureFileMode':oct(stat.S_IMODE((private/'fixture-private.json').stat().st_mode)),'secretFileMode':oct(stat.S_IMODE((private/'proof-secret.json').stat().st_mode))}}
env=os.environ|{'CLOUDFLARE_ACCOUNT_ID':'7f5b0b8b0b9a6b6ff21ca2ef97a34476','WRANGLER_SEND_METRICS':'false'}

def cli(args):
 r=subprocess.run(['pnpm','exec','wrangler']+args,cwd=root/'apps/web',env=env,capture_output=True,text=True,timeout=90)
 if r.returncode:return {'readSucceeded':False,'exitCode':r.returncode}
 return json.loads(r.stdout)

sql=f"SELECT (SELECT COUNT(*) FROM User WHERE id='{user}') AS users,(SELECT COUNT(*) FROM AuthSession WHERE user_id='{user}') AS sessions,(SELECT COUNT(*) FROM UploadSession WHERE user_id='{user}') AS uploads"
db=cli(['d1','execute','DB','--env','preview','--remote','--command',sql,'--json'])
result['fixtureRows']=db[0]['results'][0] if isinstance(db,list) else db
version=cli(['versions','view','2e9188e4-6a9b-4f05-83d6-3cb628e56015','--env','preview','--json'])
bindings=[]
def walk(value):
 if isinstance(value,dict):
  if 'type'in value and 'name'in value:bindings.append(value)
  for v in value.values():walk(v)
 elif isinstance(value,list):
  for v in value:walk(v)
walk(version)
result['deployedMetadata']={'queriedVersion':'2e9188e4-6a9b-4f05-83d6-3cb628e56015','readSucceeded':not(isinstance(version,dict) and version.get('readSucceeded') is False),'selectedBindings':[]}
for b in bindings:
 if b['name']in ['APP_ENV','UPLOAD_PROOF_ENABLED','UPLOAD_PROOF_TOKEN','UPLOADS_ENABLED','R2_UPLOAD_ACCESS_KEY_ID','R2_UPLOAD_SECRET_ACCESS_KEY']:
  row={'name':b['name'],'type':b['type']}
  if b['type']=='plain_text' and b['name']in ['APP_ENV','UPLOAD_PROOF_ENABLED','UPLOADS_ENABLED']:row['value']=b.get('text')
  result['deployedMetadata']['selectedBindings'].append(row)
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs):return None
opener=urllib.request.build_opener(NoRedirect());observations=[]
for path in ['/api/health','/_task32_upload_proof']:
 headers={'X-Upload-Proof':fixture['proofToken']} if path.startswith('/_task32') else {}
 req=urllib.request.Request('https://clipverti-web-preview.sandiledlmn.workers.dev'+path,headers=headers,method='GET')
 try:
  try:response=opener.open(req,timeout=45)
  except urllib.error.HTTPError as error:response=error
  with response:
   data=response.read(8192);text=data.decode('utf-8','replace');ct=response.headers.get('Content-Type','');title=re.search(r'<title[^>]*>(.*?)</title>',text,re.I|re.S)
   row={'path':path,'method':'GET','status':response.status,'contentType':ct,'cfMitigated':response.headers.get('cf-mitigated'),'cfRay':response.headers.get('CF-Ray'),'classification':'HTML' if '<html'in text.lower() or title else 'text','capturedBytes':len(data)}
   try:
    value=json.loads(text);row['classification']='JSON';row['jsonKeys']=sorted(value.keys()) if isinstance(value,dict) else []
   except ValueError:pass
   if title:row['title']=re.sub(r'\s+',' ',title.group(1)).strip()[:120]
   row['manualChallengeRequired']=row['cfMitigated']=='challenge' or row.get('title')in ['Just a moment...','Attention Required! | Cloudflare']
 except Exception as error:row={'path':path,'method':'GET','errorType':type(error).__name__}
 observations.append(row)
 if row.get('manualChallengeRequired'):break
result['http']=observations
(base/'read-only-http-diagnostic-result.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
