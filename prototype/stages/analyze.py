"""Offline CPU analysis worker; stdout is exclusively the versioned JSON result."""
import hashlib
import json
import math
import os
import platform
import re
import resource
import subprocess
import sys
import threading
import time
import uuid
import tempfile

MODEL_SHA = '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4'
NUMBER = r'[-+0-9.eE]+'


def digest(path):
    value = hashlib.sha256()
    with open(path, 'rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            value.update(block)
    return value.hexdigest()


def validate_request(value):
    keys = {'schemaVersion', 'stage', 'jobId', 'inputId', 'inputPath', 'inputSha256',
            'sourceSha256', 'transcriptSha256', 'durationSeconds', 'config'}
    config_keys = {'workerVersion', 'modelPath', 'modelSha256', 'opencvVersion', 'numpyVersion',
                   'workerSha256', 'ffmpegVersion', 'chunkSeconds',
                   'maxDimension', 'faceSampleFps', 'shotThreshold', 'silenceNoiseDb',
                   'silenceMinSeconds', 'faceScoreThreshold', 'faceNmsThreshold', 'maxFaces', 'threads'}
    if not isinstance(value, dict) or set(value) != keys:
        raise ValueError('Invalid analysis request fields.')
    if type(value['schemaVersion']) is not int or value['schemaVersion'] != 1 or value['stage'] != 'analysis':
        raise ValueError('Unsupported analysis request version/stage.')
    for key in ('jobId', 'inputId'):
        if not isinstance(value[key], str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,100}', value[key]):
            raise ValueError('Invalid analysis identifier.')
    for key in ('inputSha256', 'sourceSha256', 'transcriptSha256'):
        if not isinstance(value[key], str) or not re.fullmatch(r'[a-f0-9]{64}', value[key]):
            raise ValueError('Invalid analysis evidence checksum.')
    duration = value['durationSeconds']
    if type(duration) not in (int, float) or not math.isfinite(duration) or not 0 < duration <= 5400:
        raise ValueError('Analysis duration must be within source bounds.')
    config = value['config']
    if not isinstance(config, dict) or set(config) != config_keys:
        raise ValueError('Invalid analysis configuration fields.')
    fixed = {'workerVersion': 4, 'chunkSeconds': 60, 'modelSha256': MODEL_SHA, 'opencvVersion': '4.13.0',
             'numpyVersion': '2.2.6', 'maxDimension': 640, 'faceSampleFps': 2, 'maxFaces': 20, 'threads': 2}
    if any(config[key] != expected or isinstance(config[key], bool) for key, expected in fixed.items()):
        raise ValueError('Unsupported analysis runtime/configuration.')
    if not isinstance(config['workerSha256'], str) or not re.fullmatch(r'[a-f0-9]{64}', config['workerSha256']):
        raise ValueError('Invalid worker checksum.')
    if not isinstance(config['ffmpegVersion'], str) or not config['ffmpegVersion']:
        raise ValueError('Invalid FFmpeg version.')
    for key, low, high in [('shotThreshold', 1, 100), ('silenceNoiseDb', -100, -1),
                           ('silenceMinSeconds', .001, 10), ('faceScoreThreshold', .1, 1),
                           ('faceNmsThreshold', .001, 1)]:
        number = config[key]
        if type(number) not in (int, float) or not math.isfinite(number) or not low <= number <= high:
            raise ValueError('Invalid detector threshold.')
    for path in (value['inputPath'], config['modelPath']):
        if not isinstance(path, str) or not 0 < len(path) <= 4096 or not os.path.isfile(path):
            raise ValueError('Analysis media/model file is missing.')
    return value


class Events:
    def __init__(self, duration):
        self.duration = duration
        self.cuts = []
        self.times = []
        self.silences = []
        self.silence_start = None
        self.tail = ''

    def line(self, line):
        self.tail = (self.tail + line)[-65536:]
        cut = re.search(r'lavfi.scd.score: (' + NUMBER + r'), lavfi.scd.time: (' + NUMBER + ')', line)
        if cut:
            score, stamp = map(float, cut.groups())
            if not math.isfinite(score) or not math.isfinite(stamp):
                raise ValueError('Invalid shot detector timestamp.')
            if 0 < stamp < self.duration:
                self.cuts.append((stamp, score))
        stamp = re.search(r'(?:Parsed_showinfo_.*\bn:|^frame:)\s*(\d+)\s+pts:.*?pts_time:(' + NUMBER + ')', line)
        if stamp:
            index, number = int(stamp[1]), float(stamp[2])
            if index != len(self.times) or not math.isfinite(number) or number < 0:
                raise ValueError('Invalid face sample timestamp sequence.')
            self.times.append(number)
            if len(self.times) > math.ceil(self.duration * 2) + 2:
                raise ValueError('Face sample output exceeds source coverage.')
        start = re.search(r'(?:\bsilence_start:\s*|^lavfi\.silence_start=)(' + NUMBER + ')', line)
        end = re.search(r'(?:\bsilence_end:\s*|^lavfi\.silence_end=)(' + NUMBER + ')', line)
        if start:
            if self.silence_start is not None:
                raise ValueError('Nested silence detector events.')
            self.silence_start = max(0., float(start[1]))
        if end:
            if self.silence_start is None:
                raise ValueError('Silence end has no start.')
            self.close_silence(float(end[1]))

    def close_silence(self, end):
        start = self.silence_start
        self.silence_start = None
        end = min(self.duration, end)
        if start is not None and end > start:
            self.silences.append({'start': start, 'end': end})

    def finish(self, audio_present):
        if self.silence_start is not None:
            self.close_silence(self.duration)
        if not audio_present:
            self.silences = [{'start': 0., 'end': self.duration}]
        shots, start, score = [], 0., None
        for stamp, next_score in self.cuts:
            if stamp <= start:
                raise ValueError('Shot detector emitted unordered cuts.')
            shots.append({'start': start, 'end': stamp, 'cutScore': score})
            start, score = stamp, next_score
        shots.append({'start': start, 'end': self.duration, 'cutScore': score})
        return shots


def normalized_faces(rows, width, height, threshold, limit):
    boxes = []
    for row in rows:
        x, y, w, h, score = map(float, [*row[:4], row[-1]])
        if not all(math.isfinite(v) for v in (x, y, w, h, score)):
            raise ValueError('Face detector returned non-finite values.')
        if not 0 <= score <= 1:
            raise ValueError('Face detector returned invalid confidence.')
        if score < threshold:
            continue
        left, top = max(0., x), max(0., y)
        right, bottom = min(width, x + w), min(height, y + h)
        if right > left and bottom > top:
            boxes.append({'x': left / width, 'y': top / height,
                          'width': (right - left) / width, 'height': (bottom - top) / height,
                          'confidence': score})
    boxes.sort(key=lambda box: box['confidence'], reverse=True)
    return boxes[:limit], len(boxes) > limit


def cpu_usage():
    return sum(resource.getrusage(who).ru_utime + resource.getrusage(who).ru_stime
               for who in (resource.RUSAGE_SELF, resource.RUSAGE_CHILDREN))


def video_stream_end(video, origin, source_duration):
    """Respect Matroska's language-suffixed duration tags without inventing frames."""
    if 'duration' in video:
        endpoint = float(video.get('start_time', 0)) + float(video['duration']) - origin
    else:
        values = [value for key, value in video.get('tags', {}).items()
                  if re.fullmatch(r'DURATION(?:-[A-Za-z0-9_]+)?', key, flags=re.IGNORECASE)]
        endpoints = []
        for value in values:
            if not isinstance(value, str) or not re.fullmatch(r'[0-9]+:[0-5][0-9]:[0-5][0-9](?:\.[0-9]+)?', value):
                raise ValueError('Invalid video duration tag.')
            hours, minutes, seconds = map(float, value.split(':'))
            endpoints.append(hours * 3600 + minutes * 60 + seconds - origin)
        if endpoints and max(endpoints) - min(endpoints) > .001:
            raise ValueError('Conflicting video duration tags.')
        endpoint = endpoints[0] if endpoints else source_duration
    if not math.isfinite(endpoint) or endpoint <= 0:
        raise ValueError('Invalid video stream endpoint.')
    return min(source_duration, endpoint)


def run(value):
    started, cpu_started = time.perf_counter(), cpu_usage()
    request = validate_request(value)
    config, duration = request['config'], request['durationSeconds']
    os.nice(10)
    import cv2
    import numpy as np
    if cv2.__version__ != config['opencvVersion'] or np.__version__ != config['numpyVersion']:
        raise ValueError('Installed vision runtime differs from pinned versions.')
    if digest(config['modelPath']) != config['modelSha256']:
        raise ValueError('Face model checksum differs from pinned evidence.')
    if digest(__file__) != config['workerSha256']:
        raise ValueError('Analysis worker differs from request identity.')
    ffmpeg_version = subprocess.check_output(['ffmpeg', '-version'], text=True).splitlines()[0]
    if ffmpeg_version != config['ffmpegVersion']:
        raise ValueError('FFmpeg differs from request identity.')
    if digest(request['inputPath']) != request['inputSha256']:
        raise ValueError('Analysis source checksum changed.')
    probe = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_streams',
                       '-show_format', '-of', 'json', request['inputPath']], timeout=30))
    video = next((s for s in probe['streams'] if s['codec_type'] == 'video'), None)
    if video is None:
        raise ValueError('Analysis requires a decodable video stream.')
    if abs(float(probe['format']['duration']) - duration) > .5:
        raise ValueError('Probed analysis duration differs from source identity.')
    origin = float(probe['format'].get('start_time', 0))
    video_end = video_stream_end(video, origin, duration)
    if not math.isfinite(origin):
        raise ValueError('Invalid source time origin.')
    width, height = int(video['width']), int(video['height'])
    rotation = next((float(s['rotation']) for s in video.get('side_data_list', []) if 'rotation' in s), 0)
    if abs(rotation) % 180 == 90:
        width, height = height, width
    scale = min(640 / width, 640 / height, 1)
    sw, sh = max(2, int(width * scale) // 2 * 2), max(2, int(height * scale) // 2 * 2)
    audio_present = any(s['codec_type'] == 'audio' for s in probe['streams'])
    cv2.setNumThreads(config['threads'])
    detector = cv2.FaceDetectorYN.create(config['modelPath'], '', (sw, sh),
               config['faceScoreThreshold'], config['faceNmsThreshold'], 5000,
               cv2.dnn.DNN_BACKEND_OPENCV, cv2.dnn.DNN_TARGET_CPU)
    def media_pass(main_start, main_end):
        seek = max(0, main_start - max(1, math.ceil(config['silenceMinSeconds'])))
        work = tempfile.TemporaryDirectory(prefix='clipverti-analysis-')
        shot_metadata = os.path.join(work.name, 'shots.txt')
        face_metadata = os.path.join(work.name, 'faces.txt')
        audio_metadata = os.path.join(work.name, 'audio.txt')
        filters = (f"[0:v:0]setpts=PTS-({origin})/TB,scale={sw}:{sh}:flags=bilinear,"
                   f"scdet=t={config['shotThreshold']},metadata=mode=print:file='{shot_metadata}':direct=1,"
                   f"fps=fps=2:start_time={seek},metadata=mode=add:key=clipverti.sample:value=1,"
                   f"metadata=mode=print:file='{face_metadata}':direct=1[v]")
        command = ['ffmpeg', '-hide_banner', '-nostdin', '-loglevel', 'info', '-threads', '2',
                   '-copyts', '-ss', str(seek), '-t', str(main_end - seek), '-i', request['inputPath'],
                   '-filter_complex_threads', '1', '-filter_complex', filters, '-map', '[v]',
                   '-an', '-threads', '1', '-pix_fmt', 'bgr24', '-f', 'rawvideo', 'pipe:1']
        if audio_present:
            command += ['-map', '0:a:0', '-vn', '-af',
                        f"asetpts=PTS-({origin})/TB,silencedetect=noise={config['silenceNoiseDb']}dB:d={config['silenceMinSeconds']},ametadata=mode=print:file='{audio_metadata}':direct=1",
                        '-f', 'null', os.devnull]
        events, errors = Events(duration), []
        process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE, bufsize=0)

        def collect():
            try:
                for raw in process.stderr:
                    events.tail = (events.tail + raw.decode('utf8', errors='replace'))[-65536:]
            except Exception as error:
                errors.append(error)
                process.terminate()

        reader = threading.Thread(target=collect, daemon=True)
        reader.start()
        detections, inference_seconds = [], 0.
        pass_started, pass_cpu = time.perf_counter(), cpu_usage()
        try:
            size = sw * sh * 3
            while True:
                chunks, remaining = [], size
                while remaining:
                    chunk = process.stdout.read(remaining)
                    if not chunk:
                        break
                    chunks.append(chunk)
                    remaining -= len(chunk)
                if not chunks:
                    break
                if remaining:
                    raise ValueError('Video decoder returned a partial frame.')
                image = np.frombuffer(b''.join(chunks), dtype=np.uint8).reshape(sh, sw, 3)
                tick = time.perf_counter()
                _, faces = detector.detect(image)
                inference_seconds += time.perf_counter() - tick
                boxes, truncated = normalized_faces([] if faces is None else faces, sw, sh,
                                                    config['faceScoreThreshold'], config['maxFaces'])
                detections.append({'faces': boxes, 'truncated': truncated})
            code = process.wait(timeout=30)
            reader.join(timeout=10)
            if reader.is_alive() or errors:
                raise ValueError('Analysis detector metadata failed.')
            if code:
                raise ValueError('Video/audio analysis decode failed: ' + events.tail[-2000:])
        finally:
            if process.poll() is None:
                process.kill()
                process.wait()
            process.stdout.close()
            process.stderr.close()
        try:
            score = None
            with open(shot_metadata) as metadata:
                for line in metadata:
                    if line.startswith('lavfi.scd.score='):
                        score = float(line.split('=', 1)[1])
                    elif line.startswith('lavfi.scd.time='):
                        stamp = float(line.split('=', 1)[1])
                        if score is None or not math.isfinite(stamp) or not math.isfinite(score):
                            raise ValueError('Invalid structured shot metadata.')
                        if 0 < stamp < duration:
                            events.cuts.append((stamp, score))
            with open(face_metadata) as metadata:
                for line in metadata:
                    if line.startswith('frame:'):
                        events.line(line)
            if audio_present:
                with open(audio_metadata) as metadata:
                    for line in metadata:
                        if line.startswith('lavfi.silence_'):
                            events.line(line)
        finally:
            work.cleanup()
        if len(detections) != len(events.times) or (not detections and main_start < video_end):
            raise ValueError('Decoded frames and sampled timestamps differ.')
        if events.silence_start is not None:
            events.close_silence(main_end)
        samples = [{'time': stamp, **found} for stamp, found in zip(events.times, detections)
                   if main_start <= stamp < main_end]
        if main_start < video_end and (not samples or samples[0]['time'] - main_start > .001 or min(main_end, video_end) - samples[-1]['time'] > 1):
            raise ValueError('Decoded checkpoint does not cover its source window.')
        return {'start': main_start, 'end': main_end,
                'cuts': [(t, score) for t, score in events.cuts if main_start <= t < main_end],
                'silences': events.silences, 'samples': samples,
                'metrics': {'mediaPassSeconds': time.perf_counter() - pass_started,
                            'faceInferenceSeconds': inference_seconds, 'cpuSeconds': cpu_usage() - pass_cpu}}

    checkpoint_dir = os.environ.get('ANALYSIS_CHECKPOINT_DIR')
    request_hash = hashlib.sha256(json.dumps(request, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
    if checkpoint_dir:
        checkpoint_dir = os.path.join(checkpoint_dir, request_hash)
        os.makedirs(checkpoint_dir, mode=0o700, exist_ok=True)
    budget = int(os.environ.get('ANALYSIS_MAX_NEW_CHUNKS', '0'))
    if budget < 0:
        raise ValueError('Checkpoint budget must be nonnegative.')
    completed, new_chunks, reused_chunks, new_seconds, new_cpu = [], 0, 0, 0., 0.
    for start in range(0, math.ceil(duration), config['chunkSeconds']):
        end = min(duration, start + config['chunkSeconds'])
        path = os.path.join(checkpoint_dir, f'{start:06d}.json') if checkpoint_dir else None
        if path and os.path.exists(path):
            with open(path) as stream:
                saved = json.load(stream)
            payload = saved['payload']
            encoded = json.dumps(payload, sort_keys=True, separators=(',', ':'), allow_nan=False).encode()
            if saved['requestSha256'] != request_hash or hashlib.sha256(encoded).hexdigest() != saved['payloadSha256']:
                raise ValueError('Checkpoint identity/checksum changed; existing evidence not overwritten.')
            if payload['start'] != start or payload['end'] != end:
                raise ValueError('Checkpoint source coverage differs.')
            reused_chunks += 1
        else:
            if budget and new_chunks >= budget:
                print(f"ANALYSIS_CHECKPOINT:{start}/{duration}", file=sys.stderr, flush=True)
                raise Checkpointed()
            payload = media_pass(start, end)
            new_chunks += 1
            new_seconds += payload['metrics']['mediaPassSeconds']
            new_cpu += payload['metrics']['cpuSeconds']
            if path:
                encoded = json.dumps(payload, sort_keys=True, separators=(',', ':'), allow_nan=False).encode()
                saved = {'schemaVersion': 1, 'requestSha256': request_hash,
                         'payloadSha256': hashlib.sha256(encoded).hexdigest(), 'payload': payload}
                temporary = os.path.join(checkpoint_dir, uuid.uuid4().hex + '.partial')
                with open(temporary, 'x', opener=lambda p, flags: os.open(p, flags, 0o600)) as stream:
                    json.dump(saved, stream, allow_nan=False)
                try:
                    os.link(temporary, path)
                finally:
                    os.unlink(temporary)
        completed.append(payload)
        print(f"ANALYSIS_PROGRESS:{end:.1f}/{duration:.1f} source seconds", file=sys.stderr, flush=True)
    events = Events(duration)
    events.cuts = [tuple(cut) for chunk in completed for cut in chunk['cuts']]
    all_silences = sorted((v for chunk in completed for v in chunk['silences']), key=lambda v: v['start'])
    for item in all_silences:
        if events.silences and item['start'] <= events.silences[-1]['end'] + .000001:
            events.silences[-1]['end'] = max(events.silences[-1]['end'], item['end'])
        else:
            events.silences.append(dict(item))
    shots = events.finish(audio_present)
    samples = [sample for chunk in completed for sample in chunk['samples']]
    if not samples or samples[0]['time'] > .001 or video_end - samples[-1]['time'] > 1:
        raise ValueError('Analysis checkpoints do not cover the full source.')
    pass_seconds = sum(chunk['metrics']['mediaPassSeconds'] for chunk in completed)
    inference_seconds = sum(chunk['metrics']['faceInferenceSeconds'] for chunk in completed)
    total_cpu = cpu_usage() - cpu_started - new_cpu + sum(c['metrics']['cpuSeconds'] for c in completed)
    total_seconds = time.perf_counter() - started - new_seconds + pass_seconds

    result = {key: value for key, value in request.items() if key != 'inputPath'}
    result.update({'media': {'width': width, 'height': height, 'sampleWidth': sw, 'sampleHeight': sh,
                   'audioPresent': audio_present, 'sourceOriginSeconds': origin, 'videoEndSeconds': video_end},
                   'shots': shots, 'silences': events.silences, 'faceSamples': samples,
                   'metrics': {'elapsedSeconds': total_seconds, 'mediaPassSeconds': pass_seconds,
                   'faceInferenceSeconds': inference_seconds, 'cpuSeconds': total_cpu,
                   'gpuSeconds': 0, 'billedUSD': None, 'sampleCount': len(samples),
                   'samplesWithFaces': sum(bool(s['faces']) for s in samples)},
                   'runtime': {'python': platform.python_version(), 'opencv': cv2.__version__, 'numpy': np.__version__,
                   'ffmpeg': ffmpeg_version,
                   'faceModel': 'YuNet-2023mar', 'analysisWorker': '4', 'checkpointReuse': str(reused_chunks), 'faceBackend': 'opencv-cpu',
                   'sampling': '2fps constant-rate source timeline; no face identity or tracking inferred'}})
    return result


class Checkpointed(Exception):
    pass


if __name__ == '__main__':
    try:
        request = json.loads(sys.stdin.buffer.read(1024 * 1024), parse_constant=lambda value: (_ for _ in ()).throw(ValueError('Non-finite JSON.')))
        json.dump(run(request), sys.stdout, allow_nan=False, separators=(',', ':'))
        sys.stdout.write('\n')
    except Checkpointed:
        sys.exit(75)
    except Exception as error:
        print(f'Analysis failed: {error}', file=sys.stderr)
        sys.exit(1)
