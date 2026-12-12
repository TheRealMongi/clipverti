"""Apply only the owner-approved additive preview migration after exact history check."""
import json, os, subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[3]
work=root/'apps/web'
out=Path(__file__).resolve().parent
env=os.environ|{'CLOUDFLARE_ACCOUNT_ID':'7f5b0b8b0b9a6b6ff21ca2ef97a34476','WRANGLER_SEND_METRICS':'false'}
r=subprocess.run(['pnpm','exec','wrangler','d1','execute','DB','--env','preview','--remote','--command','SELECT name FROM d1_migrations ORDER BY id','--json'],cwd=work,env=env,capture_output=True,text=True)
(out/'migration-before-output.txt').write_text(r.stdout+r.stderr)
if r.returncode:raise SystemExit('Migration history read failed; no migration applied.')
names=[x['name'] for x in json.loads(r.stdout)[0]['results']]
expected=['0001_init.sql','0002_auth.sql','0003_google_auth.sql','0004_account_deletion.sql']
if names==expected+['0005_uploads.sql']:
 print('Migration0005 is already applied; not replayed.')
 raise SystemExit(0)
if names!=expected:raise SystemExit('Migration history differs from approved scope; no mutation made.')
files=sorted(p.name for p in (work/'migrations').glob('*.sql'))
if files!=expected+['0005_uploads.sql']:raise SystemExit('Pending local migration scope changed; no mutation made.')
r=subprocess.run(['pnpm','exec','wrangler','d1','migrations','apply','DB','--env','preview','--remote','--force'],cwd=work,env=env,capture_output=True,text=True)
(out/'migration-apply-output.txt').write_text(r.stdout+r.stderr)
print(r.stdout)
if r.returncode:print(r.stderr)
raise SystemExit(r.returncode)
