"""Bounded, GET-only readiness check for the owned local PWA test server."""
import json
import time
import urllib.request

expires = time.monotonic() + 45
while time.monotonic() < expires:
    try:
        with urllib.request.urlopen('http://127.0.0.1:8787/manifest.webmanifest', timeout=5) as response:
            document = json.load(response)
            if response.status == 200 and document.get('name') == 'Clipverti':
                print('Native local Clipverti server is ready.')
                raise SystemExit(0)
    except (OSError, ValueError):
        pass
    time.sleep(0.5)
raise SystemExit('Local server was not ready within 45 seconds; no browser retry started.')
