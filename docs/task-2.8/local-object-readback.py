"""Verify only isolated local R2 fixture keys; expected missing A keys are positive checks."""
from pathlib import Path
import json,subprocess
root=Path(__file__).resolve().parents[2]
keys=['users/task28-native-a/projects/task28-project-a/source-fixture.txt','users/task28-native-a/projects/task28-project-a/clip-fixture.txt','users/task28-native-a/orphan-fixture.txt','users/task28-native-b/projects/task28-project-b/source-fixture.txt']
checks=[]
for index,key in enumerate(keys):
 target=root/'.cache/task-2.8-local'/f'readback-{index}.txt'
 result=subprocess.run(['pnpm','exec','wrangler','r2','object','get','clipverti-media-local/'+key,'--local','--persist-to','../../.cache/task-2.8-local/state','--file',str(target)],cwd=root/'apps/web',capture_output=True,text=True,timeout=30)
 if index<3:
  if result.returncode==0 or 'The specified key does not exist.' not in result.stdout+result.stderr:raise SystemExit('Local A object absence not confirmed')
  checks.append('A fixture object removed')
 else:
  if result.returncode!=0 or target.read_text()!='Clipverti Task2.8 local synthetic fixture. No real media.\n':raise SystemExit('Local B object preservation not confirmed')
  checks.append('B fixture object unchanged')
p=root/'docs/task-2.8/local-native-checks.json';receipt=json.loads(p.read_text());receipt['nativeObjectReadbackPending']=False;receipt['nativeObjectReadbackPassed']=True;receipt['objectChecks']=checks;p.write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps({'nativeObjectReadbackPassed':True,'removedAObjects':3,'preservedBObjects':1,'liveResourcesChanged':False}))
