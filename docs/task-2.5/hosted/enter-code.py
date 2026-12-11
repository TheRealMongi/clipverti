"""Owner enters the test code privately; it never enters argv or receipts."""
import getpass
import json
from pathlib import Path
import subprocess
import sys
import time

root = Path(__file__).resolve().parents[3]
receipt = json.loads((root / 'docs/task-2.5/hosted/preview-checks.json').read_text())
if receipt.get('finished'):
    print('Preview verification is already complete. No request sent.')
    raise SystemExit(0)
state = json.loads((root / '.cache/task-2.5-secrets/live-preview.json').read_text())
if time.time() - state['requestedAtUnix'] >= 570:
    raise SystemExit('The test code is expired or near expiry. No request sent. Tell the assistant instead of requesting another code.')
if not sys.stdin.isatty():
    raise SystemExit('Run this command in your own terminal for private code entry.')
code = getpass.getpass('Enter the six-digit Clipverti test code (hidden): ')
if len(code) != 6 or not code.isdigit():
    raise SystemExit('Expected six digits; no request sent.')
if time.time() - state['requestedAtUnix'] >= 600:
    raise SystemExit('The code expired before submission. No request sent; tell the assistant.')
result = subprocess.run([sys.executable, 'docs/task-2.5/hosted/probe.py', 'finish'],
                        input=code + '\n', text=True, cwd=root)
raise SystemExit(result.returncode)
