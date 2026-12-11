"""Verify the approved hosted runtime with an identified automation client."""
import datetime
import json
from pathlib import Path
import sys
import urllib.error
import urllib.request

origins = {
    'preview': 'https://clipverti-web-preview.sandiledlmn.workers.dev',
    'production': 'https://app.clipverti.com',
}
if len(sys.argv) != 2 or sys.argv[1] not in origins:
    raise SystemExit('Choose preview or production.')
environment = sys.argv[1]
url = origins[environment] + '/api/health'
user_agent = 'Clipverti-Deployment-Check/0.1 (+https://clipverti.com)'
rows = []
for method in ['GET', 'POST']:
    request = urllib.request.Request(
        url, method=method, headers={'User-Agent': user_agent})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            status = response.status
            headers = dict(response.headers)
            body = response.read().decode()
            final_url = response.geturl()
    except urllib.error.HTTPError as error:
        status = error.code
        headers = dict(error.headers)
        body = error.read().decode()
        final_url = error.geturl()
    rows.append({'method': method, 'status': status, 'headers': headers,
                 'body': body, 'finalUrl': final_url})
    if method == 'GET' and status != 200:
        break
passed = len(rows) == 2 and rows[0]['status'] == 200 and rows[1]['status'] == 405
if passed:
    try:
        passed = json.loads(rows[0]['body']) == {
            'service': 'clipverti-web', 'configuration': 'valid'}
    except ValueError:
        passed = False
headers = {key.lower(): value for key, value in rows[0]['headers'].items()}
passed = (passed and headers.get('cache-control') == 'no-store'
          and 'x-powered-by' not in headers
          and all(row['finalUrl'] == url for row in rows))
result = {
    'verifiedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    'environment': environment, 'userAgent': user_agent,
    'tlsCertificateValidation': 'Python default verified HTTPS',
    'passed': passed, 'requests': rows,
    'automaticRetries': 0, 'securitySettingsChanged': False,
}
output = Path('docs/deployments/task-2.2') / (
    environment + '-hosted-verification-identified-client.json')
with output.open('x') as handle:
    handle.write(json.dumps(result, indent=2) + '\n')
print(json.dumps({'passed': passed, 'environment': environment,
                  'statuses': [row['status'] for row in rows],
                  'cacheControl': headers.get('cache-control'),
                  'evidence': str(output)}))
if not passed:
    raise SystemExit('Hosted verification failed; stop deployment progression.')
