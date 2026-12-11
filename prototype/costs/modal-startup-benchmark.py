"""Small-payload cold/warm readiness trial. Prepared; requires owner run approval."""
import argparse
import hashlib
import json
import math
import os
import platform
from pathlib import Path
import resource
import re
import subprocess
import sys
import threading
import time
import uuid

import modal

ROOT = Path(__file__).resolve().parents[2] if modal.is_local() else Path('/root')
REVISION = 'a29b04bd15381511a9af671baec01072039215e3'
MODEL_RELATIVE = Path('hub/models--Systran--faster-whisper-medium.en/snapshots')/REVISION
MODEL = ROOT/'prototype/.model-cache'/MODEL_RELATIVE
DESTINATION = 'prototype/outputs/costs/modal-startup-trial-v1'
CALL_TIMEOUT = 90
TRIAL_DEADLINE = 180

# Same CUDA/library/model image specification as the completed ASR trial.
image = (modal.Image.from_registry('nvidia/cuda:12.4.1-cudnn-runtime-ubuntu22.04', add_python='3.12')
         .pip_install('faster-whisper==1.2.1', 'ctranslate2==4.6.0'))
if modal.is_local():
    image = image.add_local_dir(MODEL, remote_path='/model', copy=True)
app = modal.App('clipverti-cost-startup-trial')


def file_sha256(path):
    digest = hashlib.sha256()
    with Path(path).open('rb') as source:
        for chunk in iter(lambda: source.read(1024*1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def verify_model_assets():
    manifest = json.loads((ROOT/'prototype/model-assets.json').read_text())
    assets = []
    for asset in manifest['assets']:
        cache_path = asset.get('cachePath')
        if cache_path is None:
            continue
        if not isinstance(cache_path, str):
            raise ValueError('Invalid model cache path')
        relative = Path(cache_path)
        if relative.parent != MODEL_RELATIVE:
            continue
        expected = asset['sha256']
        if not isinstance(expected, str) or len(expected) != 64 or any(c not in '0123456789abcdef' for c in expected):
            raise ValueError('Invalid model asset checksum')
        if file_sha256(ROOT/'prototype/.model-cache'/relative) != expected:
            raise ValueError('Pinned model asset changed')
        assets.append({'path':str(relative), 'sha256':expected})
    required = {'model.bin', 'config.json', 'tokenizer.json', 'vocabulary.txt'}
    if {Path(a['path']).name for a in assets} != required or len(assets) != len(required):
        raise ValueError('Pinned model manifest is incomplete or duplicated')
    if {p.name for p in MODEL.iterdir()} != required:
        raise ValueError('Pinned model snapshot has unexpected contents')
    return assets


@app.cls(image=image, gpu='A10', cpu=(2, 2), memory=(8192, 8192),
         max_containers=1, min_containers=0, scaledown_window=30,
         timeout=CALL_TIMEOUT, startup_timeout=CALL_TIMEOUT, retries=0)
class ReadinessProbe:
    @modal.enter()
    def load(self):
        started = time.perf_counter()
        import faster_whisper
        import ctranslate2
        from faster_whisper import WhisperModel
        imported = time.perf_counter()
        self.model = WhisperModel('/model', device='cuda', compute_type='float16')
        ready = time.perf_counter()
        self.readiness = {'containerIdentity':str(uuid.uuid4()),
                          'moduleImportSeconds':imported-started,
                          'modelConstructionSeconds':ready-imported,
                          'setupSeconds':ready-started, 'readyAt':time.time(),
                          'runtime':{'python':platform.python_version(),
                                     'fasterWhisper':faster_whisper.__version__,
                                     'ctranslate2':ctranslate2.__version__}}
        self.calls = 0

    @modal.method()
    def probe(self):
        self.calls += 1
        # No audio argument, speech recognition, or media processing.
        return {**self.readiness, 'callOrdinal':self.calls, 'handlerEnteredAt':time.time()}


def validate_response(value, ordinal, prior=None):
    if not isinstance(value, dict):
        raise ValueError('Readiness response must be an object')
    identity = value.get('containerIdentity')
    try:
        uuid.UUID(identity)
    except (ValueError, TypeError, AttributeError):
        raise ValueError('Invalid readiness container identity') from None
    for key in ('moduleImportSeconds', 'modelConstructionSeconds', 'setupSeconds', 'readyAt', 'handlerEnteredAt'):
        number = value.get(key)
        if isinstance(number, bool) or not isinstance(number, (int, float)) or not math.isfinite(number) or number < 0:
            raise ValueError('Invalid readiness timing: '+key)
    if value.get('callOrdinal') != ordinal or isinstance(value.get('callOrdinal'), bool):
        raise ValueError('Unexpected readiness call ordinal')
    if value['handlerEnteredAt'] < value['readyAt'] or value['readyAt'] <= 0:
        raise ValueError('Handler entered before model readiness')
    if abs(value['moduleImportSeconds']+value['modelConstructionSeconds']-value['setupSeconds']) > .001:
        raise ValueError('Inconsistent initialization measurements')
    runtime = value.get('runtime')
    if not isinstance(runtime, dict) or runtime.get('fasterWhisper') != '1.2.1' or runtime.get('ctranslate2') != '4.6.0':
        raise ValueError('Readiness runtime differs from pinned libraries')
    if not isinstance(runtime.get('python'), str) or not runtime['python'].startswith('3.12.'):
        raise ValueError('Readiness runtime differs from pinned Python')
    if prior is not None:
        for key in ('containerIdentity', 'readyAt', 'moduleImportSeconds', 'modelConstructionSeconds', 'setupSeconds', 'runtime'):
            if value[key] != prior[key]:
                raise ValueError('Warm probe did not reuse the initialized worker')


def save_exclusive(path, value):
    with path.open('x') as output:
        os.chmod(path, 0o600)
        json.dump(value, output, indent=2)


def stop_trial(app_id, receipt_path, expired):
    if not isinstance(app_id, str) or not re.fullmatch(r'ap-[A-Za-z0-9]+', app_id):
        raise ValueError('Cannot stop a trial without its exact app ID')
    expired.set()
    receipt = {'appId':app_id, 'reason':'Readiness trial deadline exceeded',
               'stopRequestAccepted':False}
    print('Deadline reached; requesting stop of this startup trial app only', flush=True)
    try:
        subprocess.run([sys.executable, '-m', 'modal', 'app', 'stop', app_id],
                       capture_output=True, text=True, timeout=15, check=True)
        receipt['stopRequestAccepted'] = True
    except Exception as error:
        receipt['errorType'] = type(error).__name__
    save_exclusive(receipt_path, receipt)


def main(check_only=False):
    soft, hard = resource.getrlimit(resource.RLIMIT_AS)
    cap = 2*1024**3
    resource.setrlimit(resource.RLIMIT_AS, (min(soft, cap) if soft != resource.RLIM_INFINITY else cap, hard))
    assets = verify_model_assets()
    script_sha = file_sha256(Path(__file__))
    if check_only:
        print(json.dumps({'status':'local_preflight_passed', 'modelAssets':len(assets),
                          'scriptSha256':script_sha, 'cloudCalls':0}), flush=True)
        return
    destination = ROOT/DESTINATION
    destination.mkdir(parents=True, exist_ok=True)
    # Claim before app.run(): replay cannot build an image or submit another call.
    save_exclusive(destination/'attempt.json', {'startedAt':time.time(), 'scriptSha256':script_sha,
        'modelAssets':assets, 'scope':'Two small-payload GPU/model readiness calls; no audio or transcription',
        'spendingCeilingUSD':'0.10', 'gpu':'A10', 'maxCalls':2,
        'trialDeadlineSeconds':TRIAL_DEADLINE,
        'callTimeoutSeconds':CALL_TIMEOUT, 'cpuLimitCores':2, 'memoryLimitMiB':8192})
    records = []
    with modal.enable_output(), app.run():
        expired = threading.Event()
        watchdog = threading.Timer(TRIAL_DEADLINE, stop_trial,
            args=(app.app_id, destination/'watchdog.json', expired))
        watchdog.daemon = True
        watchdog.start()
        try:
            probe = ReadinessProbe()
            prior = None
            for ordinal, label in enumerate(('first', 'warm'), start=1):
                print('Submitting '+label+' readiness probe (no audio payload)', flush=True)
                submitted = time.time()
                started = time.perf_counter()
                call = probe.probe.spawn()
                try:
                    result = call.get(timeout=CALL_TIMEOUT)
                except Exception as error:
                    try:
                        call.cancel(terminate_containers=True)
                    except Exception as cleanup_error:
                        save_exclusive(destination/'failure.json', {'label':label,
                            'errorType':type(error).__name__, 'cancellationConfirmed':False,
                            'cancellationErrorType':type(cleanup_error).__name__})
                        raise RuntimeError('Probe failed and cancellation was not confirmed; inspect this trial app before any retry') from error
                    save_exclusive(destination/'failure.json', {'label':label,
                        'errorType':type(error).__name__, 'cancellationConfirmed':True})
                    raise
                record = {'label':label, 'appId':app.app_id, 'functionCallId':call.object_id,
                    'submittedAt':submitted, 'receivedAt':time.time(),
                    'clientElapsedSeconds':time.perf_counter()-started, 'result':result,
                    'billedUSD':None, 'gpuSecondsBilled':None,
                    'scope':'Small-payload readiness round trip; includes network/scheduling. Not pure provider boot time.'}
                # Preserve rejected responses as well as successful measurements.
                save_exclusive(destination/(label+'.json'), record)
                if expired.is_set():
                    raise TimeoutError('Readiness trial deadline exceeded')
                validate_response(result, ordinal, prior)
                records.append(record)
                prior = result
                print('Saved '+label+' readiness response', flush=True)
        finally:
            watchdog.cancel()
            watchdog.join(timeout=16)
    save_exclusive(destination/'verification.json', {'status':'passed',
        'appId':records[0]['appId'], 'sameInitializedWorker':True,
        'firstClientSeconds':records[0]['clientElapsedSeconds'],
        'warmClientSeconds':records[1]['clientElapsedSeconds'],
        'modelSetupSeconds':records[0]['result']['setupSeconds'],
        'firstReceiptSha256':file_sha256(destination/'first.json'),
        'warmReceiptSha256':file_sha256(destination/'warm.json')})


if __name__ == '__main__' and modal.is_local():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Validate local pinned assets only; no cloud calls')
    args = parser.parse_args()
    main(check_only=args.check)
