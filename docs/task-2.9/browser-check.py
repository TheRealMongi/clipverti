"""Bounded local token preview; retain launch diagnostics before checking success."""
import argparse
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('stage', choices=('first', 'remaining'))
parser.add_argument('--context', choices=('restricted', 'host'), default='restricted')
args = parser.parse_args()
root = Path(__file__).resolve().parents[2]
out = root / 'docs/task-2.9'
private = root / '.cache/task-2.9-browser'
private.mkdir(mode=0o700, parents=True, exist_ok=True)
os.chmod(private, 0o700)
receipt_path = out / 'browser-checks.json'
if args.stage == 'first':
    if receipt_path.exists():
        raise SystemExit('Existing receipt; review before another launch.')
    results = []
    variants = [(1440, 'light')]
else:
    existing = json.loads(receipt_path.read_text())
    results = existing['results']
    if len(results) != 1 or not results[0]['passed']:
        raise SystemExit('First variant has not passed; stop.')
    variants = [(1440, 'dark'), (390, 'light'), (390, 'dark')]
for width, theme in variants:
    prefix = private / f'{args.context}-{width}-{theme}'
    # Preserve claims from the original restricted-context helper.
    if args.context == 'restricted' and (private / f'{width}-{theme}.claimed').exists():
        raise SystemExit('Original restricted launch already reserved; stop.')
    claim = prefix.with_suffix('.claimed')
    with claim.open('x') as handle:
        handle.write('One bounded launch reserved; no automatic retry.\n')
    with tempfile.TemporaryDirectory(prefix='clipverti-token-chrome-', dir='/tmp') as profile:
        command = ['/usr/bin/google-chrome', '--headless=new', '--no-sandbox', '--disable-gpu',
                   '--disable-background-networking', '--no-first-run', '--no-default-browser-check',
                   f'--user-data-dir={profile}', f'--window-size={width},1000', '--force-device-scale-factor=1',
                   '--virtual-time-budget=2000', f'--screenshot={out}/{width}-{theme}.png', '--dump-dom',
                   f'{out.as_uri()}/token-preview.html?theme={theme}']
        try:
            run = subprocess.run(command, capture_output=True, text=True, timeout=35)
        except subprocess.TimeoutExpired as error:
            prefix.with_suffix('.status.json').write_text(json.dumps({'timedOut': True}) + '\n')
            raise SystemExit('Chrome launch timed out; stop and inspect diagnostics.') from error
        prefix.with_suffix('.stdout').write_text(run.stdout)
        prefix.with_suffix('.stderr').write_text(run.stderr)
        prefix.with_suffix('.status.json').write_text(json.dumps({'exitCode': run.returncode}) + '\n')
        if run.returncode != 0:
            raise SystemExit(f'Chrome exited {run.returncode}; diagnostics saved privately. Stop without retry.')
        match = re.search(r'<pre id="receipt">(.*?)</pre>', run.stdout, re.S)
        if not match:
            raise SystemExit('Missing browser receipt; diagnostics saved. Stop.')
        result = json.loads(match.group(1))
        if not result['passed']:
            raise SystemExit('Rendered token check failed; inspect saved DOM. Stop.')
        results.append(result)
        receipt_path.write_text(json.dumps({'passed': len(results) == 4, 'results': results,
            'scope': 'Local compiled CSS/token preview only; no authenticated or hosted actions'}, indent=2) + '\n')
        print(f'Browser token rendering passed {width}/{theme}', flush=True)
