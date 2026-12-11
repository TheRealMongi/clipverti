"""Bounded hosted checks. Credentials, challenges and cookies never enter receipts."""
import datetime
import json
import os
from pathlib import Path
import sys
import urllib.error
import urllib.request

base = 'https://clipverti-web-preview.sandiledlmn.workers.dev'
recipient = 'therealmongi@gmail.com'
private = Path('.cache/task-2.5-secrets/live-preview.json')
receipt_path = Path('docs/task-2.5/hosted/preview-checks.json')
receipt = json.loads(receipt_path.read_text()) if receipt_path.exists() else {
    'origin': base, 'recipient': recipient, 'checks': [], 'maxPotentialEmails': 2,
    'emailRequestsAttempted': 0, 'emailsAcceptedByApp': 0,
    'automaticRetries': 0, 'tlsValidation': 'default verified HTTPS'}
state = json.loads(private.read_text()) if private.exists() else {}

def save():
    receipt['updatedAt'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    receipt_path.write_text(json.dumps(receipt, indent=2) + '\n')
    fd = os.open(private, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w') as f:
        json.dump(state, f)

def request(method, path, body=None, origin=base, cookie=None):
    headers = {'User-Agent': 'Clipverti-Deployment-Check/0.1 (+https://clipverti.com)'}
    if origin is not None:
        headers['Origin'] = origin
    if body is not None:
        headers['Content-Type'] = 'application/json'
    if cookie:
        headers['Cookie'] = cookie
    if path == '/api/auth/request' and body == {'email': recipient} and origin == base:
        if receipt['emailRequestsAttempted'] >= 2:
            raise SystemExit('Email request ceiling reached')
        receipt['emailRequestsAttempted'] += 1
        save()
    req = urllib.request.Request(base + path, method=method, headers=headers,
        data=json.dumps(body).encode() if body is not None else None)
    try:
        response = urllib.request.urlopen(req, timeout=30)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        result = (response.status, dict(response.headers), response.read().decode())
        if response.geturl() != base + path:
            raise SystemExit('Unexpected redirect')
    return result

def check(name, result, expected):
    status, headers, body = result
    receipt['checks'].append({'name': name, 'status': status, 'expected': expected,
                              'passed': status == expected})
    save()
    if status != expected:
        raise SystemExit('Check failed: ' + name + ' status ' + str(status))
    return headers, body

mode = sys.argv[1]
if mode == 'start':
    if receipt['emailRequestsAttempted']:
        raise SystemExit('Saved request already exists; do not send again')
    headers, text = check('health', request('GET', '/api/health'), 200)
    assert json.loads(text) == {'service': 'clipverti-web', 'configuration': 'valid'}
    assert headers.get('Cache-Control', headers.get('cache-control')) == 'no-store'
    check('login', request('GET', '/login'), 200)
    check('unauthenticated session', request('GET', '/api/auth/session'), 401)
    check('method rejection', request('GET', '/api/auth/verify'), 405)
    check('foreign origin rejection', request('POST', '/api/auth/request',
        {'email': recipient}, origin='https://untrusted.example'), 403)
    check('missing origin rejection', request('POST', '/api/auth/request',
        {'email': recipient}, origin=None), 403)
    check('invalid email rejection', request('POST', '/api/auth/request', {'email': 'invalid'}), 400)
    headers, text = check('authorised email request', request('POST', '/api/auth/request', {'email': recipient}), 200)
    state['challenge'] = json.loads(text)['challenge']
    receipt['emailsAcceptedByApp'] += 1
    state['requestedAtUnix'] = int(datetime.datetime.now(datetime.timezone.utc).timestamp())
    save()
    headers, _ = check('immediate email cooldown', request('POST', '/api/auth/request', {'email': recipient}), 429)
    assert int(headers.get('Retry-After', headers.get('retry-after', '0'))) > 0
    receipt['awaitingCode'] = True
    save()
    print(json.dumps({'preflightPassed': True, 'emailsAcceptedByApp': 1,
                      'cooldownVerified': True, 'receipt': str(receipt_path)}))
elif mode == 'finish':
    if receipt.get('finished') or not state.get('challenge'):
        raise SystemExit('No pending verification')
    print('Ready for private test code.', flush=True)
    code = sys.stdin.readline().strip()
    if len(code) != 6 or not code.isdigit():
        raise SystemExit('Invalid code shape')
    wrong = str((int(code[0]) + 1) % 10) + code[1:]
    check('wrong code rejection', request('POST', '/api/auth/verify', {'challenge': state['challenge'], 'code': wrong}), 400)
    headers, _ = check('real code verification', request('POST', '/api/auth/verify', {'challenge': state['challenge'], 'code': code}), 200)
    cookie = headers.get('Set-Cookie', headers.get('set-cookie', ''))
    for flag in ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']:
        assert flag.lower() in cookie.lower(), flag
    assert cookie.startswith('__Host-clipverti_session=')
    state['cookie'] = cookie.split(';')[0]
    receipt['cookieFlagsVerified'] = True
    save()
    _, text = check('session identity', request('GET', '/api/auth/session', cookie=state['cookie']), 200)
    assert json.loads(text)['user']['email'] == recipient
    check('cookie isolation', request('GET', '/api/auth/session'), 401)
    check('replay rejection', request('POST', '/api/auth/verify', {'challenge': state['challenge'], 'code': code}), 400)
    check('logout', request('POST', '/api/auth/logout', {}, cookie=state['cookie']), 200)
    check('revoked session rejection', request('GET', '/api/auth/session', cookie=state['cookie']), 401)
    throttled = False
    for attempt in range(31):
        result = request('POST', '/api/auth/verify', {'challenge': '0' * 64, 'code': '000000'})
        if result[0] == 429:
            check('network verify rate limit', result, 429)
            assert int(result[1].get('Retry-After', result[1].get('retry-after', '0'))) > 0
            throttled = True
            break
        check('invalid challenge ' + str(attempt + 1), result, 400)
    assert throttled, 'No rate-limit response within bound'
    receipt.update(finished=True, awaitingCode=False, passed=True)
    state.pop('cookie', None)
    save()
    print(json.dumps({'passed': True, 'cookieFlagsVerified': True,
                      'networkRateLimit': True, 'receipt': str(receipt_path)}))
else:
    raise SystemExit('Choose start or finish')
