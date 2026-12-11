"""Receive approved one-time credentials through non-echoing stdin, never argv."""
import json
import os
from pathlib import Path
import secrets
import sys

root = Path('.cache/task-2.5-secrets')
root.mkdir(mode=0o700, exist_ok=True)
os.chmod(root, 0o700)
print('Ready for two private credential inputs.', flush=True)
for _ in range(2):
    entry = json.loads(sys.stdin.readline())
    environment = entry['environment']
    if environment not in ['preview', 'production']:
        raise SystemExit('Invalid environment')
    key = entry['resendKey']
    if not key.startswith('re_') or len(key) < 20:
        raise SystemExit('Invalid credential shape')
    target = root / (environment + '.json')
    descriptor = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, 'w') as handle:
        json.dump({'RESEND_API_KEY': key, 'AUTH_SECRET': secrets.token_hex(32)}, handle)
    print(environment + ': private staging saved (0600).', flush=True)
