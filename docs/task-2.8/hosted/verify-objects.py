"""Verify approved preview fixture objects; remove only its separate control object."""
import json,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[3];private=root/'.cache/task-2.8-hosted'
f=json.loads((private/'fixture.json').read_text());assert f['bucket']=='clipverti-media-preview'
checks=[]
for index,key in enumerate(f['ownerKeys']+[f['controlKey']]):
    target=private/f'object-readback-{index}.txt'
    r=subprocess.run(['pnpm','exec','wrangler','r2','object','get',f['bucket']+'/'+key,'--remote','--env','preview','--file',str(target)],cwd=root/'apps/web',capture_output=True,text=True,timeout=60)
    if index<3:
        if r.returncode==0 or 'The specified key does not exist.' not in r.stdout+r.stderr:raise SystemExit('Approved owner-object absence not confirmed; stop')
        checks.append('owner fixture absent')
    else:
        if r.returncode or target.read_bytes()!=(private/'body.txt').read_bytes():raise SystemExit('Control preservation not confirmed; stop')
        checks.append('control fixture intact')
r=subprocess.run(['pnpm','exec','wrangler','r2','object','delete',f['bucket']+'/'+f['controlKey'],'--remote','--env','preview'],cwd=root/'apps/web',capture_output=True,text=True,timeout=60)
if r.returncode:raise SystemExit('Approved control fixture cleanup failed; stop')
receipt={'passed':True,'ownerFixtureObjectsAbsent':3,'separateControlObjectPreserved':True,'separateControlObjectCleanedAfterVerification':True,'realVideosUploaded':False}
(root/'docs/task-2.8/hosted/deletion-object-check.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps(receipt))
