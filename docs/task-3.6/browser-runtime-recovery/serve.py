from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit, unquote
ROOT = (Path(__file__).resolve().parents[3] / ".cache/task-3.6-runtime").resolve()
class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)
    def do_GET(self):
        relative = unquote(urlsplit(self.path).path).lstrip("/")
        target = (ROOT / relative).resolve()
        if not target.is_relative_to(ROOT):
            self.send_error(403)
            return
        if relative == "projects" or relative == "new" or relative.startswith("projects/"):
            self.path = "/index.html"
        if target.is_dir() and relative:
            self.send_error(404)
            return
        super().do_GET()
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
    def list_directory(self, path):
        self.send_error(404)
        return None
assert ROOT.is_dir()
print("Task3.6 public-fixture-only server: http://127.0.0.1:8793", flush=True)
ThreadingHTTPServer(("127.0.0.1", 8793), Handler).serve_forever()
