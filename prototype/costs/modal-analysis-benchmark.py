"""Bounded full-source analysis measurement, using the current native worker."""
import hashlib
import json
import os
from pathlib import Path
import resource
import subprocess
import tempfile
import time

import modal

ROOT = Path(__file__).resolve().parents[2] if modal.is_local() else Path('/root')
MODEL_SHA = '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4'
INDEX = 'prototype/outputs/transcripts/analysis-corpus-03c47a61981d2db6ca9b5c37e405a549fde3ac6dcbd3f199935d0c1c8ba735c1.json'
image = (modal.Image.debian_slim(python_version='3.12').apt_install('ffmpeg')
         .pip_install('numpy==2.2.6', 'opencv-python-headless==4.13.0.92'))
if modal.is_local():
    image = (image.add_local_file(ROOT/'prototype/stages/analyze.py', '/worker/analyze.py', copy=True)
             .add_local_file(ROOT/'prototype/.model-cache/analysis/face_detection_yunet_2023mar.onnx', '/worker/faces.onnx', copy=True))
app = modal.App('clipverti-cost-analysis-trial')
results_volume = modal.Volume.from_name('clipverti-cost-analysis-results', create_if_missing=True)


def file_sha256(path):
    digest = hashlib.sha256()
    with Path(path).open('rb') as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def request_from_result(result):
    keys = ('schemaVersion', 'stage', 'jobId', 'inputId', 'inputSha256',
            'sourceSha256', 'transcriptSha256', 'durationSeconds', 'config')
    request = {k: result[k] for k in keys}
    request['config'] = dict(request['config'])
    return request


@app.function(image=image, cpu=2, memory=4096, max_containers=1,
              min_containers=0, scaledown_window=2, timeout=1800, retries=0,
              volumes={'/results': results_volume})
def analyze(source_name: str, request: dict, worker_sha: str):
    if source_name != request['inputSha256'] + '.media':
        raise ValueError('Unexpected staged source name')
    if hashlib.sha256(Path('/worker/analyze.py').read_bytes()).hexdigest() != worker_sha:
        raise ValueError('Worker changed')
    if hashlib.sha256(Path('/worker/faces.onnx').read_bytes()).hexdigest() != MODEL_SHA:
        raise ValueError('Face model changed')
    cache_key = hashlib.sha256(json.dumps({'request':request,'workerSha256':worker_sha},sort_keys=True).encode()).hexdigest()
    cache = Path('/results')/(request['inputId']+'-'+cache_key+'.json')
    results_volume.reload()
    if cache.exists():
        saved = json.loads(cache.read_text())
        if saved['result']['inputSha256']!=request['inputSha256'] or saved['result']['config']['workerSha256']!=worker_sha:
            raise ValueError('Stored remote result identity mismatch')
        return {**saved, 'reusedRemoteResult':True}
    source_path = Path('/results/staging')/source_name
    if file_sha256(source_path) != request['inputSha256']:
        raise ValueError('Staged input changed')
    with tempfile.TemporaryDirectory() as directory:
        request['inputPath'] = str(source_path)
        request['config'].update(workerVersion=4, workerSha256=worker_sha,
                                 modelPath='/worker/faces.onnx', modelSha256=MODEL_SHA,
                                 ffmpegVersion=subprocess.check_output(['ffmpeg', '-version'], text=True).splitlines()[0])
        started = time.monotonic()
        process = subprocess.run(['python', '/worker/analyze.py'], input=json.dumps(request),
                                 capture_output=True, text=True, timeout=1740,
                                 env={**os.environ, 'OMP_NUM_THREADS':'2', 'OPENBLAS_NUM_THREADS':'2'})
        if process.returncode:
            raise RuntimeError(process.stderr[-3000:])
        result = json.loads(process.stdout)
        if result['inputSha256'] != request['inputSha256'] or result['inputId'] != request['inputId']:
            raise ValueError('Analysis result identity mismatch')
        response = {'result':result, 'remoteWallSeconds':time.monotonic()-started,
                    'billedUSD':None, 'scope':'Full-source analysis; provider billing report required',
                    'reusedRemoteResult':False, 'remoteCachePath':cache.name}
        temporary = cache.with_suffix('.partial')
        with temporary.open('x') as f:
            json.dump(response,f)
        temporary.rename(cache)
        results_volume.commit()
        return response


@app.local_entrypoint()
def main(input_id: str = '', recovery: bool = False):
    if not recovery:
        raise ValueError('Only explicit streamed recovery is supported; original attempts are retained')
    # A failed allocation must stop this client before it can exhaust host RAM.
    soft, hard = resource.getrlimit(resource.RLIMIT_AS)
    cap = 2 * 1024**3
    resource.setrlimit(resource.RLIMIT_AS, (min(soft, cap) if soft != resource.RLIM_INFINITY else cap, hard))
    index = json.loads((ROOT/INDEX).read_text())
    manifest = json.loads((ROOT/'prototype/corpus-manifest.json').read_text())
    entries = [e for e in index['entries'] if not input_id or e['inputId']==input_id]
    if recovery:
        checkpoint = json.loads((ROOT/'prototype/costs/modal-analysis-checkpoint.json').read_text())
        for item in checkpoint['verifiedResults']:
            if hashlib.sha256((ROOT/item['path']).read_bytes()).hexdigest()!=item['sha256']:
                raise ValueError('Verified checkpoint changed')
        entries = [e for e in entries if e['inputId'] in checkpoint['remainingInputIds']]
    if not entries:
        raise ValueError('No matching corpus input')
    worker_sha = hashlib.sha256((ROOT/'prototype/stages/analyze.py').read_bytes()).hexdigest()
    folder = ROOT/'prototype/outputs/costs/modal-analysis-streamed-recovery'
    folder.mkdir(parents=True, exist_ok=True)
    for entry in entries:
        reference_bytes = Path(entry['path']).read_bytes()
        if hashlib.sha256(reference_bytes).hexdigest()!=entry['sha256']:
            raise ValueError('Reference result changed')
        request = request_from_result(json.loads(reference_bytes))
        record = next(f for f in manifest['files'] if f['id']==entry['inputId'])
        source_path = ROOT/record.get('processing_input',record['path'])
        if file_sha256(source_path)!=request['inputSha256']:
            raise ValueError('Source changed before submission')
        claim = folder/(entry['inputId']+'-attempt.json')
        with claim.open('x') as f:
            os.chmod(f.name,0o600)
            json.dump({'startedAt':time.time(),'request':request,'workerSha256':worker_sha},f)
        source_name = request['inputSha256']+'.media'
        staged_path = '/staging/'+source_name
        started = time.monotonic()
        print('Streaming source from disk for '+entry['inputId']+' ('+str(source_path.stat().st_size)+' bytes)',flush=True)
        with results_volume.batch_upload(force=True) as batch:
            batch.put_file(source_path, staged_path, mode=0o600)
        print('Upload complete. Submitting full analysis for '+entry['inputId'],flush=True)
        response = analyze.remote(source_name, request, worker_sha)
        response['clientElapsedSeconds'] = time.monotonic()-started
        with (folder/(entry['inputId']+'-result.json')).open('x') as f:
            os.chmod(f.name,0o600)
            json.dump(response,f,indent=2)
        results_volume.remove_file(staged_path)
        print('Saved analysis for '+entry['inputId'],flush=True)
