"""Verify exact fixture cleanup, preserved signing keys and unchanged production; read only."""
from pathlib import Path
import json,os,re,subprocess
from concurrent.futures import ThreadPoolExecutor
root=Path(__file__).resolve().parents[3];base=Path(__file__).resolve().parent
trial=json.loads((base/'browser-recovery-result.json').read_text());scope=json.loads((base/'proof-scope.json').read_text())
user=scope['fixtureUserId'];upload=trial['uploadApplicationId'];assert re.fullmatch(r'upload-proof-[a-f0-9-]{36}',user) and re.fullmatch(r'[a-f0-9-]{36}',upload)
env=os.environ|{'CLOUDFLARE_ACCOUNT_ID':'7f5b0b8b0b9a6b6ff21ca2ef97a34476','WRANGLER_SEND_METRICS':'false'}
sql=f"SELECT (SELECT COUNT(*) FROM User WHERE id='{user}') AS users,(SELECT COUNT(*) FROM AuthSession WHERE user_id='{user}') AS sessions,(SELECT COUNT(*) FROM UploadSession WHERE user_id='{user}') AS uploads,(SELECT COUNT(*) FROM Project WHERE user_id='{user}') AS projects,(SELECT COUNT(*) FROM CreditLedger WHERE user_id='{user}') AS ledger,(SELECT COUNT(*) FROM Job WHERE project_id='{upload}') AS jobs"
commands={
 'fixture':['d1','execute','DB','--env','preview','--remote','--command',sql,'--json'],
 'bucket':['r2','bucket','info','clipverti-media-preview','--json'],
 'secrets':['secret','list','--env','preview'],
 'production':['deployments','list','--env','production','--json'],
 'preview':['deployments','list','--env','preview','--json']}
def run(item):
 name,args=item;r=subprocess.run(['pnpm','exec','wrangler']+args,cwd=root/'apps/web',env=env,capture_output=True,text=True,timeout=90)
 if r.returncode:return name,{'readFailed':True,'exitCode':r.returncode}
 return name,json.loads(r.stdout)
with ThreadPoolExecutor(max_workers=4) as pool:raw=dict(pool.map(run,commands.items()))
if any(isinstance(v,dict) and v.get('readFailed') for v in raw.values()):raise SystemExit('A final read failed; no success recorded.')
fixture=raw['fixture'][0]['results'][0];names=sorted(x['name'] for x in raw['secrets'])
before=json.loads((base/'production-deployments-before.json').read_text())
result={'fixtureRows':fixture,'bucket':{k:raw['bucket'].get(k) for k in ['name','object_count','bucket_size']},'previewSecretNames':names,'proofSecretRemoved':'UPLOAD_PROOF_TOKEN'not in names,'signingSecretsRemain':all(k in names for k in ['R2_UPLOAD_ACCESS_KEY_ID','R2_UPLOAD_SECRET_ACCESS_KEY']),'productionDeploymentUnchanged':raw['production'][0]['id']==before[0]['id'] and raw['production'][0]['versions']==before[0]['versions'],'productionDeploymentId':raw['production'][0]['id'],'productionVersions':raw['production'][0]['versions'],'previewDeploymentId':raw['preview'][0]['id'],'previewVersions':raw['preview'][0]['versions']}
result['passed']=all(v==0 for v in fixture.values()) and str(raw['bucket'].get('object_count'))=='0' and result['proofSecretRemoved'] and result['signingSecretsRemain'] and result['productionDeploymentUnchanged']
(base/'final-read-only-result.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2));raise SystemExit(0 if result['passed'] else 1)
