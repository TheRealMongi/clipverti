"""Owner-only hidden OAuth credential entry; no download or secret in argv/chat."""
import getpass
import json
import os
from pathlib import Path
import sys

if len(sys.argv)!=2 or sys.argv[1] not in ['preview','production']:
    raise SystemExit('Choose preview or production.')
if not sys.stdin.isatty():
    raise SystemExit('Run in your own terminal for hidden input.')
env=sys.argv[1]
root=Path(__file__).resolve().parents[2]/'.cache/task-2.6-secrets'
root.mkdir(mode=0o700,parents=True,exist_ok=True)
os.chmod(root,0o700)
target=root/(env+'.json')
if target.exists():
    raise SystemExit('A private client file already exists; no overwrite performed.')
client_id=getpass.getpass('Paste the replacement Google client ID (hidden): ').strip()
secret=getpass.getpass('Paste its client secret (hidden): ').strip()
if not client_id.endswith('.apps.googleusercontent.com') or len(secret)<20:
    raise SystemExit('Credential shape invalid; nothing saved.')
if client_id=='754915203157-0t4nkj9cm3pivtm2qjuu9ftvdo2uo1m9.apps.googleusercontent.com':
    raise SystemExit('That is the deleted exposed client; nothing saved.')
fd=os.open(target,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
with os.fdopen(fd,'w') as f:
    json.dump({'GOOGLE_CLIENT_ID':client_id,'GOOGLE_CLIENT_SECRET':secret},f)
print(env+': credentials saved privately (0600). No values printed or uploaded.')
