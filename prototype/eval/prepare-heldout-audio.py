"""Prepare and fully verify local held-out audio. No credentials or network calls."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import wave

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'prototype/stages'))
from transcribe import extract_audio


def checksum(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def reference(path):
    return {'path': str(Path(path).resolve()), 'sha256': checksum(path)}


def decoded_samples(path):
    with tempfile.TemporaryFile() as diagnostics:
        child = subprocess.Popen(['ffmpeg', '-v', 'error', '-xerror', '-nostdin', '-threads', '2',
                                  '-i', str(path), '-map', '0:a:0', '-ac', '1', '-ar', '16000',
                                  '-f', 's16le', 'pipe:1'], stdout=subprocess.PIPE, stderr=diagnostics)
        count = 0
        while chunk := child.stdout.read(1024 * 1024):
            count += len(chunk)
        if child.wait(timeout=1800) != 0 or count % 2:
            raise ValueError('Prepared compressed audio failed complete decode; inspect the local files.')
        return count // 2


def main():
    os.nice(10)
    pointer = ROOT / 'prototype/eval/iteration-03/active-heldout-source.json'
    pointer_bytes = pointer.read_bytes()
    source_ref = json.loads(pointer_bytes)
    if checksum(source_ref['path']) != source_ref['sha256']:
        raise ValueError('Active source record changed; inspect it before preparation.')
    source = json.loads(Path(source_ref['path']).read_text())
    path = Path(source['sourcePath'])
    print('Verifying source bytes before local audio preparation.', flush=True)
    if checksum(path) != source['sourceSha256']:
        raise ValueError('Source media bytes changed; inspect the source before preparation.')
    identity = {'source': source_ref, 'sourceSha256': source['sourceSha256'],
                'inputId': source['inputId'], 'sourceOffsetSeconds': 0,
                'extractor': reference(ROOT / 'prototype/stages/transcribe.py'),
                'preparer': reference(Path(__file__)),
                'ffmpegVersion': subprocess.run(['ffmpeg', '-version'], capture_output=True, text=True, check=True).stdout,
                'encoding': {'codec': 'libopus', 'bitrate': '48k', 'channels': 1,
                             'inputSampleRate': 16000, 'vbr': 'on', 'application': 'audio'}}
    if float(source['metadata']['format']['start_time']) != 0:
        raise ValueError('This preparation requires reviewed source-origin handling for nonzero starts.')
    key = hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest()
    folder = ROOT / 'prototype/outputs/heldout-audio' / (source['inputId'] + '-' + key)
    folder.mkdir(parents=True, exist_ok=True, mode=0o700)
    output = folder / 'preparation.json'
    if output.exists():
        previous = json.loads(output.read_text())
        if previous['identity'] != identity:
            raise ValueError('Saved audio preparation identity differs.')
        for ref in [previous['pcm'], previous['compressed'], previous['importRequest']]:
            if checksum(ref['path']) != ref['sha256']:
                raise ValueError('Saved audio preparation bytes differ; no overwrite or retry.')
        print(json.dumps({'path': str(output), 'sha256': checksum(output), 'reused': True}))
        return
    pcm, compressed = folder / 'audio-16k-mono.wav', folder / 'audio-48kbit-mono.ogg'
    if pcm.exists() or compressed.exists():
        raise ValueError('Partial local audio preparation exists; inspect before retrying.')
    started = time.monotonic()
    print('Extracting mono 16 kHz PCM with the existing source-timeline-preserving extractor.', flush=True)
    extract_audio(str(path), pcm)
    with wave.open(str(pcm), 'rb') as stream:
        if (stream.getnchannels(), stream.getsampwidth(), stream.getframerate(), stream.getcomptype()) != (1, 2, 16000, 'NONE'):
            raise ValueError('Extracted PCM format differs from the timing contract.')
        original_samples = stream.getnframes()
    print('Encoding small Opus copy locally, then checking its complete decoded sample count.', flush=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-xerror', '-nostdin', '-threads', '2', '-i', str(pcm),
                    '-map', '0:a:0', '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'libopus', '-b:a', '48k',
                    '-vbr', 'on', '-application', 'audio', '-threads', '2', '-map_metadata', '-1', '-n', str(compressed)],
                   capture_output=True, check=True, timeout=1800)
    samples = decoded_samples(compressed)
    if abs(samples - original_samples) > 16:
        raise ValueError('Compression changed decoded sample duration by more than one millisecond.')
    duration = samples / 16000
    if abs(original_samples / 16000 - source['durationSeconds']) > .001 or duration > source['durationSeconds'] + .001:
        raise ValueError('Audio sample duration differs from the inspected source; no timing clamp is allowed.')
    if checksum(path) != source['sourceSha256'] or pointer.read_bytes() != pointer_bytes:
        raise ValueError('Source bytes or active source selection changed during audio preparation.')
    request = {'inputId': source['inputId'], 'sourceSha256': source['sourceSha256'],
               'audioSha256': checksum(compressed), 'sourceDurationSeconds': source['durationSeconds'],
               'sourceOffsetSeconds': 0, 'audioDurationSeconds': duration,
               'options': {'model': 'nova-3', 'language': 'en', 'diarize_model': 'latest',
                           'punctuate': True, 'utterances': True}}
    request_path = folder / 'deepgram-import-request.json'
    with request_path.open('x') as stream:
        stream.write(json.dumps(request, indent=2) + '\n')
    result = {'schemaVersion': 1, 'stage': 'heldout_local_audio_preparation', 'identity': identity,
              'pcm': reference(pcm), 'compressed': reference(compressed), 'importRequest': reference(request_path),
              'pcmSamples16k': original_samples, 'compressedDecodedSamples16k': samples,
              'audioDurationSeconds': duration, 'compressedBytes': compressed.stat().st_size,
              'elapsedSeconds': time.monotonic() - started, 'providerRequests': 0,
              'externalUploadApproved': False, 'spendApproved': False,
              'modelSuggestionsGenerated': False, 'status': 'prepared_locally_not_authorized_for_submission'}
    with output.open('x') as stream:
        stream.write(json.dumps(result, indent=2) + '\n')
    print(json.dumps({'path': str(output), 'sha256': checksum(output), 'audioBytes': result['compressedBytes'],
                      'durationSeconds': duration, 'sampleDifference': samples - original_samples,
                      'providerRequests': 0}), flush=True)


if __name__ == '__main__':
    main()
