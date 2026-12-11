"""Isolated owner-approved sample-accurate speech ending, with a bounded silent video tail."""
import array
import hashlib
import json
import math
import os
from pathlib import Path
import resource
import subprocess
import sys
import tempfile
import time
import wave

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'stages'))
import render


def checked(ref):
    if render.sha(ref['path']) != ref['sha256']:
        raise ValueError('Audio-tail input checksum changed')
    return json.loads(Path(ref['path']).read_text())


def publish(path, value):
    data = (json.dumps(value, indent=2) + '\n').encode()
    if path.exists():
        if path.read_bytes() != data:
            raise ValueError('Refusing to overwrite audio-tail evidence')
    else:
        with path.open('xb') as f:
            f.write(data)


def samples(video_start, video_end, speech_start, speech_end, rate):
    if not all(math.isfinite(v) for v in [video_start, video_end, speech_start, speech_end]) or rate < 8000:
        raise ValueError('Invalid audio-tail sample parameters')
    if not 20 <= video_end - video_start <= 90 or not video_start <= speech_start < speech_end < video_end:
        raise ValueError('Audio-tail order/duration differs')
    # Never read source samples beginning at or after the next utterance. The last
    # approved word is retained to native audio-sample precision, explicitly recorded.
    first = math.floor(speech_start * rate + 1e-7)
    last = math.floor(speech_end * rate + 1e-7)
    precision = 1 / rate + 1 / 48000
    lead = first / rate - video_start
    tail = video_end - last / rate
    if lead < -precision or lead > .001 + precision or tail < 0 or tail > .025 + precision:
        raise ValueError('Audio-tail padding exceeds approved precision/bound')
    if last <= first or last / rate > speech_end + 1e-9:
        raise ValueError('Audio-tail sample endpoint includes following speech')
    return {'sourceSampleRate': rate, 'firstSourceSample': first, 'endSourceSampleExclusive': last,
            'actualSourceAudioStart': first / rate, 'actualSourceAudioEnd': last / rate,
            'requestedSourceAudioStart': speech_start, 'requestedSourceAudioEnd': speech_end,
            'sourceEndQuantizationSeconds': last / rate - speech_end,
            'leadSamples48000': max(0, round(lead * 48000)),
            'totalSamples48000': round((video_end - video_start) * 48000),
            'maximumRoundingSeconds': precision, 'requestedTailSilenceSeconds': video_end - speech_end}


def pad_audio(source, dest, plan):
    # Trim at the original sample rate BEFORE resampling: no future utterance can
    # bleed backwards through a resampling filter. A lossless proof precedes AAC.
    graph = (f"atrim=start_sample={plan['firstSourceSample']}:end_sample={plan['endSourceSampleExclusive']},"
             f"asetpts=PTS-STARTPTS,aresample=48000,adelay={plan['leadSamples48000']}S:all=1,"
             f"apad=whole_len={plan['totalSamples48000']},atrim=end_sample={plan['totalSamples48000']}")
    render.run(['ffmpeg', '-v', 'error', '-xerror', '-nostdin', '-n', '-threads', '2', '-i', str(source),
                '-vn', '-af', graph, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', str(dest)])
    with wave.open(str(dest), 'rb') as wav:
        if wav.getframerate() != 48000 or wav.getnframes() != plan['totalSamples48000'] or wav.getnchannels() != 2:
            raise ValueError('Lossless audio-tail sample schedule differs')
        pcm = wav.readframes(wav.getnframes())
    # Aresample may round length by one sample; test only the tail known to be pad.
    source_duration = (plan['endSourceSampleExclusive'] - plan['firstSourceSample']) / plan['sourceSampleRate']
    pad_start = plan['leadSamples48000'] + math.ceil(source_duration * 48000) + 1
    if pad_start >= plan['totalSamples48000'] or any(pcm[pad_start * 4:]):
        raise ValueError('Lossless audio tail is not silent')
    return {'sha256': render.sha(dest), 'samples': plan['totalSamples48000'], 'sampleRate': 48000,
            'verifiedSilentFromSample': pad_start, 'verifiedTailSilentSamples': plan['totalSamples48000'] - pad_start,
            'filter': graph}


def verify_encoded_tail(path, spec, config):
    meta = render.verify(path, spec, config, True)
    with tempfile.TemporaryDirectory(prefix='clipverti-tail-check-') as folder:
        out = Path(folder) / 'decoded.wav'
        render.run(['ffmpeg', '-v', 'error', '-xerror', '-nostdin', '-n', '-threads', '2', '-i', str(path),
                    '-vn', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', str(out)])
        with wave.open(str(out), 'rb') as wav:
            count = wav.getnframes(); target = round(meta['videoDuration'] * 48000)
            if abs(count - target) > 1024:
                raise ValueError('Decoded audio duration differs')
            wav.setpos(max(0, target - 240)); values = array.array('h', wav.readframes(min(240, count - max(0, target - 240))))
        if not values or max(abs(v) for v in values) > 64:
            raise ValueError('Encoded final audio tail is not silent within codec tolerance')
    return meta


def execute(request_path):
    started = time.monotonic(); cpu = resource.getrusage(resource.RUSAGE_CHILDREN)
    q = json.loads(Path(request_path).read_text())
    if q['approval'] != {'answer': 'approved', 'scope': 'sample_accurate_audio_end_with_25ms_silent_video_tail'}:
        raise ValueError('Missing approved sample-accurate audio recovery')
    approved = checked(q['approvedPlan'])
    for key in ['inputId', 'originalRank', 'approval', 'sourcePath', 'sourceSha256', 'transcript', 'analysis',
                'snapping', 'reframing', 'defaultFrameEvidence', 'videoRange', 'speechRange', 'config']:
        if q[key] != approved[key]:
            raise ValueError('Audio-tail request differs from approved plan')
    if q['inputId'] != 'LOCAL-10' or q['originalRank'] != 6:
        raise ValueError('Audio-tail recovery is restricted to the approved candidate')
    transcript, analysis, snap, reframing = [checked(q[k]) for k in ['transcript', 'analysis', 'snapping', 'reframing']]
    if any(v['inputId'] != q['inputId'] or v['sourceSha256'] != q['sourceSha256'] for v in [transcript, analysis, snap, reframing]):
        raise ValueError('Audio-tail source identity differs')
    if (analysis['transcriptSha256'] != q['transcript']['sha256'] or snap['transcriptSha256'] != q['transcript']['sha256']
        or reframing['transcriptSha256'] != q['transcript']['sha256'] or snap['analysisSha256'] != q['analysis']['sha256']
        or reframing['analysisSha256'] != q['analysis']['sha256']):
        raise ValueError('Audio-tail transcript identity differs')
    baseline_frames = checked(q['defaultFrameEvidence'])
    if (baseline_frames['identity']['sourceSha256'] != q['sourceSha256']
        or baseline_frames['identity']['snappingSha256'] != reframing['snappingSha256']
        or not any(v['rank'] == 6 and v['reason'] == 'no_source_frame_in_safe_interval' for v in baseline_frames['result']['reviews'])):
        raise ValueError('Audio-tail default frame evidence differs')
    if render.sha(snap['sentenceEvidencePath']) != snap['sentenceEvidenceSha256']:
        raise ValueError('Audio-tail reviewed sentence evidence changed')
    cut = next(c for c in snap['decisions'] if c['proposal']['rank'] == q['originalRank'])
    context = next(c for c in reframing['clips'] if c['rank'] == q['originalRank'])
    if cut['status'] != 'snapped' or context['qualityStatus'] != 'ready' or q['speechRange'] != {'start': cut['start'], 'end': cut['end']}:
        raise ValueError('Audio-tail speech range differs from approved snapping')
    if q['videoRange'] != {'start': 1604.44, 'end': 1682.72} or q['speechRange'] != {'start': 1604.4401, 'end': 1682.695}:
        raise ValueError('Audio-tail candidate ranges differ from specific approval')
    if q['config'] != {'width': 720, 'height': 1280, 'crf': 20, 'preset': 'fast'}:
        raise ValueError('Audio-tail output settings differ')
    if render.sha(q['sourcePath']) != q['sourceSha256']:
        raise ValueError('Audio-tail source checksum changed')
    identity = {'requestSha256': render.sha(request_path), 'workerSha256': render.sha(__file__),
                'renderWorkerSha256': render.sha(render.__file__), 'ffmpeg': render.run(['ffmpeg', '-version']).splitlines()[0]}
    key = hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest()
    folder = Path(q['outputDir']); folder.mkdir(parents=True, exist_ok=True)
    dest = folder / f'LOCAL-10-rank-6-audio-tail-{key}.mp4'; receipt_path = dest.with_suffix('.json')
    if receipt_path.exists():
        old = json.loads(receipt_path.read_text())
        if old['identity'] != identity or render.sha(dest) != old['sha256']:
            raise ValueError('Saved audio-tail identity/hash differs')
        verify_encoded_tail(dest, old['videoSpec'], q['config'])
        return {'path': str(dest), 'receiptPath': str(receipt_path), 'sha256': old['sha256'], 'reused': True}
    if dest.exists():
        raise ValueError('Unverified audio-tail output exists')
    print('Checking measured source frames around the approved clip.', file=sys.stderr, flush=True)
    vstart, vend = q['videoRange']['start'], q['videoRange']['end']
    raw = json.loads(render.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-read_intervals',
        f'{vstart - 2:.6f}%{vend + 4:.6f}', '-show_frames', '-show_streams', '-of', 'json', q['sourcePath']]))
    video = raw['streams'][0]
    if (video['width'], video['height']) != (analysis['media']['width'], analysis['media']['height']) or video.get('sample_aspect_ratio', '1:1') not in ('1:1', 'N/A'):
        raise ValueError('Audio-tail source geometry differs')
    if any(abs(float(s.get('rotation', 0))) > 1e-7 for s in video.get('side_data_list', [])):
        raise ValueError('Audio-tail rotated source requires review')
    times = render.timeline(raw, analysis['media']['sourceOriginSeconds'])
    a = render.nearest(times, vstart, {'min': vstart, 'max': vstart})
    b = render.nearest(times, vend, {'min': vend, 'max': vend})
    spec = {'rank': 6, 'sourceStart': vstart, 'sourceEnd': vend, 'frameTimes': times[a:b], 'endBoundaryFrame': times[b]}
    if not spec['frameTimes'] or not 20 <= vend - vstart <= 90:
        raise ValueError('Audio-tail video frame schedule differs')
    words = [w for s in transcript['segments'] for w in s['words']]
    speech = q['speechRange']
    for edge in [speech['start'], speech['end']]:
        if any(w['start'] < edge < w['end'] for w in words):
            raise ValueError('Audio-tail source speech boundary cuts a word')
    if not cut['startBoundary']['allowedInterval']['min'] <= vstart <= cut['startBoundary']['allowedInterval']['max']:
        raise ValueError('Audio-tail video opening is unsafe')
    for edge in [vstart, vend]:
        if any(1e-7 < abs(edge - s['start']) < .12 - 1e-7 for s in analysis['shots'][1:]):
            raise ValueError('Audio-tail video boundary enters shot guard')
    info = render.probe(q['sourcePath'])
    audio = next(s for s in info['streams'] if s['codec_type'] == 'audio')
    if abs(float(audio.get('start_time', 0))) > 1e-7 or analysis['media']['sourceOriginSeconds'] != 0:
        raise ValueError('Audio-tail sample origin requires explicit review')
    plan = samples(vstart, vend, speech['start'], speech['end'], int(audio['sample_rate']))
    timeline_path = folder / f'source-frames-{key}.json'
    publish(timeline_path, {'identity': identity, 'sourceSha256': q['sourceSha256'], 'probeInterval': [vstart - 2, vend + 4],
                            'origin': analysis['media']['sourceOriginSeconds'], 'frameTimes': times, 'videoSpec': spec})
    temporary = folder / f'.audio-tail-{key}.partial.mp4'
    if temporary.exists():
        raise ValueError('Retained partial audio-tail output needs inspection')
    with tempfile.TemporaryDirectory(prefix='clipverti-audio-tail-') as temp:
        temp = Path(temp); only_video = temp / 'video.mp4'; pcm = temp / 'speech-and-silence.wav'
        print(f'Rendering {len(spec["frameTimes"])} source frames; source speech ends before the following utterance.', file=sys.stderr, flush=True)
        video_result = render.render({'sourcePath': q['sourcePath'], 'outputPath': str(only_video), 'spec': spec,
                                      'clip': context, 'config': q['config'], 'media': {**analysis['media'], 'audioPresent': False}})
        proof = pad_audio(q['sourcePath'], pcm, plan)
        print('Muxing exact speech and silent tail; verifying full frame/audio output.', file=sys.stderr, flush=True)
        render.run(['ffmpeg', '-v', 'error', '-xerror', '-nostdin', '-n', '-threads', '2', '-i', str(only_video),
                    '-i', str(pcm), '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-ar', '48000',
                    '-b:a', '128k', '-t', f'{vend - vstart:.9f}', '-map_metadata', '-1', '-map_chapters', '-1',
                    '-movflags', '+faststart', str(temporary)])
        meta = verify_encoded_tail(temporary, spec, q['config'])
        if render.sha(q['sourcePath']) != q['sourceSha256'] or identity['workerSha256'] != render.sha(__file__) or identity['renderWorkerSha256'] != render.sha(render.__file__):
            raise ValueError('Audio-tail source/worker changed during execution')
        os.link(temporary, dest); temporary.unlink()
    used = resource.getrusage(resource.RUSAGE_CHILDREN)
    receipt = {'identity': identity, 'inputId': q['inputId'], 'originalRank': q['originalRank'], 'videoSpec': spec,
               'sourceAudio': plan, 'losslessAudioProof': proof, 'videoResult': video_result, 'metadata': meta,
               'sha256': render.sha(dest), 'sourceFrameEvidence': {'path': str(timeline_path), 'sha256': render.sha(timeline_path)},
               'metrics': {'elapsedSeconds': time.monotonic() - started, 'cpuSeconds': used.ru_utime + used.ru_stime - cpu.ru_utime - cpu.ru_stime,
                           'gpuSeconds': 0, 'billedUSD': 0}, 'scope': 'Owner-approved audio-only end with bounded silent tail; original benchmark unchanged; follow-up viewing required.'}
    publish(receipt_path, receipt)
    return {'path': str(dest), 'receiptPath': str(receipt_path), 'sha256': receipt['sha256'], 'reused': False}


if __name__ == '__main__':
    try:
        os.nice(10)
        print(json.dumps(execute(sys.argv[1])))
    except Exception as error:
        print(str(error), file=sys.stderr); sys.exit(1)
