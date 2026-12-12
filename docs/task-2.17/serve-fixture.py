"""Serve only compiled, synthetic shell assets to the owner's LAN devices."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse

parser=argparse.ArgumentParser()
parser.add_argument('--bind',required=True)
parser.add_argument('--port',type=int,default=8788)
args=parser.parse_args()
root=Path(__file__).resolve().parents[2]/'.cache/task-2.17-physical-fixture'
if not (root/'index.html').is_file():raise SystemExit('Build the isolated static fixture first.')
if any(p.is_symlink() for p in root.rglob('*')):raise SystemExit('Unexpected symlink in static fixture.')
class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'none'; base-uri 'self'")
        super().end_headers()
    def list_directory(self,path):
        self.send_error(404)
        return None
server=ThreadingHTTPServer((args.bind,args.port),partial(Handler,directory=str(root)))
print(f'Physical shell fixture ready at http://{args.bind}:{args.port}/',flush=True)
try:server.serve_forever()
except KeyboardInterrupt:pass
finally:server.server_close()
