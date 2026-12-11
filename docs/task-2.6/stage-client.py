"""Capture one OAuth client from non-echoing stdin into ignored private staging."""
import json
import os
from pathlib import Path
import sys

print('Ready for private OAuth client.',flush=True)
entry=json.loads(sys.stdin.readline())
env=entry['environment']
assert env in ['preview','production']
assert entry['GOOGLE_CLIENT_ID'].endswith('.apps.googleusercontent.com')
assert len(entry['GOOGLE_CLIENT_SECRET'])>=20
root=Path('.cache/task-2.6-secrets');root.mkdir(mode=0o700,exist_ok=True);os.chmod(root,0o700)
fd=os.open(root/(env+'.json'),os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
with os.fdopen(fd,'w') as f:json.dump({k:entry[k] for k in ['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET']},f)
print(env+': OAuth client privately saved (0600).',flush=True)
