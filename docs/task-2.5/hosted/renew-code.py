"""Use the one remaining approved real-email slot; never retry automatically."""
import datetime
import json
import os
from pathlib import Path
import time
import urllib.error
import urllib.request

root = Path(__file__).resolve().parents[3]
receipt_path = root / 'docs/task-2.5/hosted/preview-checks.json'
private_path = root / '.cache/task-2.5-secrets/live-preview.json'
r = json.loads(receipt_path.read_text())
if r.get('finished'):
    raise SystemExit('Verification is already complete. No request sent.')
s = json.loads(private_path.read_text())
assert r['recipient'] == 'therealmongi@gmail.com'
assert r['emailsAcceptedByApp'] == 1 and not r.get('renewalReserved')
assert any(c['name'] == 'immediate email cooldown' and c['status'] == 429 for c in r['checks'])
assert time.time() - s['requestedAtUnix'] >= 570
assert not r.get('finished')
# Reserve the final slot before network I/O, including ambiguous network failures.
r['renewalReserved'] = True
r['maxRealEmails'] = 2
r['realEmailSlotsReserved'] = 2
r['emailRequestsAttempted'] += 1
r['accountingNote'] = 'One earlier request was confirmed HTTP429 before send; renewal uses the second and final real-email slot.'
receipt_path.write_text(json.dumps(r, indent=2) + '\n')
req = urllib.request.Request(r['origin'] + '/api/auth/request', method='POST',
    headers={'User-Agent':'Clipverti-Deployment-Check/0.1 (+https://clipverti.com)',
             'Origin':r['origin'], 'Content-Type':'application/json'},
    data=json.dumps({'email':r['recipient']}).encode())
try:
    response = urllib.request.urlopen(req, timeout=30)
except urllib.error.HTTPError as error:
    response = error
with response:
    status = response.status
    body = response.read().decode()
r['checks'].append({'name':'final authorised fresh code request','status':status,'expected':200,'passed':status==200})
r['updatedAt'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
receipt_path.write_text(json.dumps(r, indent=2) + '\n')
if status != 200:
    raise SystemExit('Fresh code request failed; no retries or further email sends permitted.')
s['challenge'] = json.loads(body)['challenge']
s['requestedAtUnix'] = int(time.time())
s.pop('cookie', None)
fd = os.open(private_path, os.O_WRONLY | os.O_TRUNC, 0o600)
with os.fdopen(fd, 'w') as handle:
    json.dump(s, handle)
r['emailsAcceptedByApp'] = 2
r['awaitingCode'] = True
receipt_path.write_text(json.dumps(r, indent=2) + '\n')
print(json.dumps({'freshCodeAccepted':True,'realEmailSlotsRemaining':0,'recipient':r['recipient']}))
