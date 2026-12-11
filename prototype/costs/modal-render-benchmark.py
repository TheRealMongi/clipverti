"""Measure the existing native renderer on one reviewed LOCAL-04 cut."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
import uuid

import modal

ROOT = Path(__file__).resolve().parents[2] if modal.is_local() else Path('/root')
RECEIPT = 'prototype/outputs/rendering/LOCAL-04-rank-2-9dc2cabb7c22554c1944d2d8c2a387b802d88cd278855e3e5f12fa38f319b209.json'
SOURCE_HASH = '14592292ac0d032c112d3001394d85242e45bbd4eb2a5e4bdfb4b0257a394878'
image = modal.Image.debian_slim(python_version='3.12').apt_install('ffmpeg')
if modal.is_local():
    image = image.add_local_file(ROOT / 'prototype/stages/render.py', '/worker/render.py', copy=True)
app = modal.App('clipverti-cost-render-trial')


def build_request(receipt, source_path, output_path):
    identity = receipt['identity']
    if identity['inputId'] != 'LOCAL-04' or identity['sourceSha256'] != SOURCE_HASH:
        raise ValueError('Unexpected source identity')
    if identity['spec']['rank'] != 2 or len(identity['spec']['frameTimes']) != 1075:
        raise ValueError('Unexpected reference frame plan')
    return {'action': 'render', 'sourcePath': str(source_path), 'outputPath': str(output_path),
            **{key: identity[key] for key in ('spec', 'clip', 'media', 'config')}}


@app.cls(image=image, cpu=2, memory=4096, max_containers=1, min_containers=0,
         scaledown_window=60, timeout=600, retries=0)
class Renderer:
    @modal.enter()
    def initialize(self):
        self.container_identity = str(uuid.uuid4())

    @modal.method()
    def render(self, source: bytes | None, receipt: dict, worker_sha: str):
        if source is not None:
            self.source = source
        elif not hasattr(self, 'source'):
            raise ValueError('Warm call has no source cached; container was replaced')
        source = self.source
        if hashlib.sha256(source).hexdigest() != SOURCE_HASH:
            raise ValueError('Source hash mismatch')
        if hashlib.sha256(Path('/worker/render.py').read_bytes()).hexdigest() != worker_sha:
            raise ValueError('Worker hash mismatch')
        with tempfile.TemporaryDirectory() as folder:
            src, out = Path(folder)/'source.mp4', Path(folder)/'render.mp4'
            src.write_bytes(source)
            request = build_request(receipt, src, out)
            started = time.monotonic()
            completed = subprocess.run(['python', '/worker/render.py'], input=json.dumps(request),
                                       capture_output=True, text=True, timeout=570)
            if completed.returncode:
                raise RuntimeError(completed.stderr[-2500:])
            result = json.loads(completed.stdout)
            if not result['metadata']['fullDecode'] or result['metadata']['frameCount'] != 1075:
                raise ValueError('Native render verification failed')
            # The native local worker reports zero external billing; remove that
            # field here because it cannot represent Modal resource charges.
            result['metrics']['billedUSD'] = None
            return {'containerIdentity': self.container_identity,
                    'workerElapsedSeconds': time.monotonic()-started,
                    'ffmpegVersion': subprocess.check_output(['ffmpeg', '-version'], text=True),
                    'workerSha256': worker_sha, 'sourceSha256': SOURCE_HASH,
                    'output': result, 'media': out.read_bytes()}


@app.local_entrypoint()
def main():
    manifest = json.loads((ROOT/'prototype/corpus-manifest.json').read_text())
    source = Path(next(f['path'] for f in manifest['files'] if f['id']=='LOCAL-04')).read_bytes()
    if hashlib.sha256(source).hexdigest() != SOURCE_HASH:
        raise ValueError('Source changed before upload')
    receipt = json.loads((ROOT/RECEIPT).read_text())
    build_request(receipt, '/source.mp4', '/render.mp4')
    worker_sha = hashlib.sha256((ROOT/'prototype/stages/render.py').read_bytes()).hexdigest()
    folder = ROOT/'prototype/outputs/costs/modal-render-trial-v2'
    folder.mkdir(parents=True, exist_ok=True)
    with (folder/'attempt.json').open('x') as f:
        os.chmod(f.name, 0o600)
        json.dump({'startedAt': time.time(), 'sourceSha256': SOURCE_HASH,
                   'referenceReceipt': RECEIPT, 'workerSha256': worker_sha,
                   'scope': 'Two CPU native-render calls; exclusive attempt, no automatic retry'}, f)
    renderer = Renderer()
    prior = None
    for label in ('first', 'warm'):
        print(f'Submitting {label} 43-second native render', flush=True)
        started = time.monotonic()
        result = renderer.render.remote(source if label == 'first' else None, receipt, worker_sha)
        result['clientElapsedSeconds'] = time.monotonic()-started
        media = result.pop('media')
        if hashlib.sha256(media).hexdigest() != result['output']['sha256']:
            raise ValueError('Returned media hash mismatch')
        with (folder/f'{label}.mp4').open('xb') as f:
            os.chmod(f.name, 0o600)
            f.write(media)
        result['sameContainerAsFirst'] = result['containerIdentity']==prior if prior else None
        with (folder/f'{label}.json').open('x') as f:
            os.chmod(f.name, 0o600)
            json.dump(result, f, indent=2)
        if prior and result['containerIdentity'] != prior:
            raise ValueError('Second render did not reuse the first container')
        prior = result['containerIdentity']
        print(f'Saved {label} verified render', flush=True)
