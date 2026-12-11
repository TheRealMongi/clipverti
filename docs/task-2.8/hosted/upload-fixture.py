"""Approved tiny synthetic preview fixture upload; no real video or secrets."""
import json,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[3]
fixture=json.loads((root/'.cache/task-2.8-hosted/fixture.json').read_text())
assert fixture['bucket']=='clipverti-media-preview'
for key in fixture['ownerKeys']+[fixture['controlKey']]:
    result=subprocess.run(['pnpm','exec','wrangler','r2','object','put',fixture['bucket']+'/'+key,'--remote','--env','preview','--file',str(root/'.cache/task-2.8-hosted/body.txt'),'--content-type','text/plain'],cwd=root/'apps/web',capture_output=True,text=True,timeout=60)
    if result.returncode:raise SystemExit('Preview fixture upload failed; stop before deletion.')
print(json.dumps({'uploaded':4,'ownerObjects':3,'controlObjects':1,'realMediaUploaded':False}))
