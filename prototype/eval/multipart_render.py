"""Native worker for explicitly authorized, source-bound editorial joins (evaluation only)."""
import hashlib
import json
import math
from pathlib import Path
import os
import time
import resource
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'stages'))
import render


def digest(path):
    return render.sha(path)


def checked(ref):
    if digest(ref['path']) != ref['sha256']:
        raise ValueError('Multipart input checksum changed')
    return json.loads(Path(ref['path']).read_text())


def safe(time, words, cuts):
    if any(w['start'] < time < w['end'] for w in words):
        raise ValueError('Multipart boundary crosses a word')
    if any(1e-7 < abs(time - c) < .12 - 1e-7 for c in cuts):
        raise ValueError('Multipart boundary enters shot-change guard')


def prepare_parts(times, parts, words, cuts):
    specs = []
    previous = -1.
    for i, part in enumerate(parts):
        a = render.nearest(times, part['start'], part['startInterval'])
        z = render.nearest(times, part['end'], part['endInterval'])
        first, last = words[part['firstWordIndex']], words[part['lastWordIndex']]
        if times[a] < previous or times[z] <= times[a] or times[a] > first['start'] + 1e-7 or times[z] < last['end'] - 1e-7:
            raise ValueError('Multipart order/content differs')
        safe(times[a], words, cuts)
        safe(times[z], words, cuts)
        specs.append({'rank': i + 1, 'sourceStart': times[a], 'sourceEnd': times[z],
                      'frameTimes': times[a:z], 'endBoundaryFrame': times[z],
                      'sourceFirstFrame': a, 'sourceEndFrameExclusive': z})
        previous = times[z]
    total = sum(s['sourceEnd'] - s['sourceStart'] for s in specs)
    if not 20 <= total <= 90:
        raise ValueError('Joined duration outside unchanged 20–90 second limit')
    return specs


def joined_spec(specs):
    times, offset = [], 0.
    for s in specs:
        times.extend(round(offset + t - s['sourceStart'], 6) for t in s['frameTimes'])
        offset = round(offset + s['sourceEnd'] - s['sourceStart'], 6)
    if not times or any(not math.isfinite(t) for t in times) or any(a >= b for a, b in zip(times, times[1:])):
        raise ValueError('Invalid joined frame schedule')
    return {'sourceStart': 0., 'sourceEnd': offset, 'frameTimes': times, 'endBoundaryFrame': offset}


def join_parts(paths, specs, dest, config, audio=True):
    expected = joined_spec(specs)
    with tempfile.TemporaryDirectory(prefix='clipverti-join-') as folder:
        listing = Path(folder) / 'parts.ffconcat'
        lines = ['ffconcat version 1.0']
        for path, spec in zip(paths, specs, strict=True):
            escaped = str(Path(path).resolve()).replace("'", "'\\''")
            lines += [f"file '{escaped}'", f"duration {spec['sourceEnd'] - spec['sourceStart']:.9f}"]
        listing.write_text('\n'.join(lines) + '\n')
        args = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-xerror', '-nostdin', '-n', '-threads', '2',
                '-f', 'concat', '-safe', '0', '-i', str(listing)]
        graph = '[0:v]setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v]'
        if audio:
            for path in paths:
                args += ['-threads', '2', '-i', str(path)]
            for i, spec in enumerate(specs):
                duration = spec['sourceEnd'] - spec['sourceStart']
                graph += f';[{i + 1}:a]atrim=duration={duration:.9f},asetpts=PTS-STARTPTS[a{i}]'
            graph += ';' + ''.join(f'[a{i}]' for i in range(len(paths))) + f'concat=n={len(paths)}:v=0:a=1[a]'
        args += ['-filter_complex_threads', '1', '-filter_complex', graph, '-map', '[v]']
        args += ['-map', '[a]', '-c:a', 'aac', '-ar', '48000', '-b:a', '128k'] if audio else ['-an']
        args += ['-t', f"{expected['sourceEnd']:.9f}", '-frames:v', str(len(expected['frameTimes'])),
                 '-c:v', 'libx264', '-preset', config['preset'], '-crf', str(config['crf']), '-threads', '2',
                 '-fps_mode', 'passthrough', '-enc_time_base', '1:1000000', '-video_track_timescale', '1000000',
                 '-map_metadata', '-1', '-map_chapters', '-1', '-movflags', '+faststart', str(dest)]
        render.run(args)
    return render.verify(dest, expected, config, audio), expected


def publish(path, value):
    data = (json.dumps(value, indent=2) + '\n').encode()
    if path.exists():
        if path.read_bytes() != data:
            raise ValueError('Refusing to overwrite different multipart evidence')
        return
    with path.open('xb') as f:
        f.write(data)


def execute(request_path):
    started = time.monotonic()
    cpu_start = resource.getrusage(resource.RUSAGE_CHILDREN)
    request = json.loads(Path(request_path).read_text())
    if request['approval']['scope'] != 'prepare_for_owner_review' or request['approval']['answer'] != 'yes':
        raise ValueError('Missing explicit editorial preparation authorization')
    approved = checked(request['approvedPlan'])
    if approved['approval'] != request['approval'] or approved['transcript'] != request['transcript'] or approved['analysis'] != request['analysis'] or approved['editorialReview'] != request['editorialReview']:
        raise ValueError('Multipart request differs from owner-approved plan')
    for actual, expected in zip(request['parts'], approved['parts'], strict=True):
        if any(actual[k] != expected[k] for k in ['start', 'end', 'firstWordIndex', 'lastWordIndex']):
            raise ValueError('Multipart ranges differ from approved plan')
    transcript, analysis, reframing = [checked(request[k]) for k in ['transcript', 'analysis', 'reframing']]
    if transcript['inputId'] != request['inputId'] or analysis['inputId'] != request['inputId'] or reframing['inputId'] != request['inputId']:
        raise ValueError('Multipart source identity differs')
    if analysis['transcriptSha256'] != request['transcript']['sha256'] or analysis['sourceSha256'] != transcript['sourceSha256']:
        raise ValueError('Multipart transcript/analysis identity differs')
    words = [w for s in transcript['segments'] for w in s['words']]
    cuts = [s['start'] for s in analysis['shots'][1:]]
    identity = {'requestSha256': digest(request_path), 'workerSha256': digest(__file__),
                'renderWorkerSha256': digest(render.__file__), 'ffmpeg': render.run(['ffmpeg', '-version']).splitlines()[0]}
    key = hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest()
    folder = Path(request['outputDir']); folder.mkdir(parents=True, exist_ok=True)
    dest = folder / f"{request['inputId']}-rank-{request['originalRank']}-multipart-{key}.mp4"
    receipt_path = dest.with_suffix('.json')
    if digest(request['sourcePath']) != request['sourceSha256']:
        raise ValueError('Source changed before multipart rendering')
    if receipt_path.exists():
        old = json.loads(receipt_path.read_text())
        if old['identity'] != identity or digest(dest) != old['sha256']:
            raise ValueError('Saved multipart output identity/hash differs')
        render.verify(dest, old['joinedSpec'], request['config'], analysis['media']['audioPresent'])
        return {'path': str(dest), 'receiptPath': str(receipt_path), 'sha256': old['sha256'], 'reused': True}
    if dest.exists():
        raise ValueError('Unverified multipart output already exists')
    print('Inspecting source frames for both approved sections.', file=sys.stderr, flush=True)
    probed = render.probe(request['sourcePath'], True)
    video = probed['streams'][0]
    if (video['width'], video['height']) != (analysis['media']['width'], analysis['media']['height']) or video.get('sample_aspect_ratio', '1:1') not in ('1:1', 'N/A'):
        raise ValueError('Multipart source geometry differs')
    if any(abs(float(v.get('rotation', 0))) > 1e-7 for v in video.get('side_data_list', [])):
        raise ValueError('Rotated multipart source needs review')
    times = render.timeline(probed, analysis['media']['sourceOriginSeconds'])
    timeline_path = folder / f'source-frames-{key}.json'
    publish(timeline_path, {'identity': identity, 'sourceSha256': request['sourceSha256'], 'origin': analysis['media']['sourceOriginSeconds'], 'frameTimes': times})
    specs = prepare_parts(times, request['parts'], words, cuts)
    part_results = []
    with tempfile.TemporaryDirectory(prefix='clipverti-editorial-parts-') as temp:
        paths = []
        for i, (spec, context) in enumerate(zip(specs, reframing['clips'], strict=True)):
            if spec['sourceStart'] < context['sourceStart'] or spec['sourceEnd'] > context['sourceEnd'] or context['qualityStatus'] != 'ready':
                raise ValueError('Reframing context does not cover internal part')
            path = Path(temp) / f'part-{i}.mp4'
            print(f'Rendering internal section {i + 1}/{len(specs)}; {len(spec["frameTimes"])} frames.', file=sys.stderr, flush=True)
            result = render.render({'sourcePath': request['sourcePath'], 'outputPath': str(path), 'spec': spec,
                                    'clip': context, 'config': request['config'], 'media': analysis['media']})
            paths.append(path); part_results.append(result)
        print('Joining verified sections and checking the complete frame/audio schedule.', file=sys.stderr, flush=True)
        temporary = folder / f'.multipart-{key}.partial.mp4'
        if temporary.exists():
            raise ValueError('Partial multipart output retained; inspect it before a retry')
        metadata, expected = join_parts(paths, specs, temporary, request['config'], analysis['media']['audioPresent'])
        if digest(request['sourcePath']) != request['sourceSha256'] or identity['renderWorkerSha256'] != digest(render.__file__) or identity['workerSha256'] != digest(__file__):
            raise ValueError('Source or implementation changed during multipart work')
        os.link(temporary, dest); temporary.unlink()
    receipt = {'identity': identity, 'inputId': request['inputId'], 'originalRank': request['originalRank'],
               'parts': specs, 'partResults': part_results, 'joinedSpec': expected, 'metadata': metadata,
               'sha256': digest(dest), 'sourceFrameEvidence': {'path': str(timeline_path), 'sha256': digest(timeline_path)},
               'metrics': {'elapsedSeconds': time.monotonic() - started, 'cpuSeconds': resource.getrusage(resource.RUSAGE_CHILDREN).ru_utime + resource.getrusage(resource.RUSAGE_CHILDREN).ru_stime - cpu_start.ru_utime - cpu_start.ru_stime, 'gpuSeconds': 0, 'billedUSD': 0}, 'scope': 'Owner-authorized editorial join; follow-up viewing required. Original benchmark unchanged.'}
    publish(receipt_path, receipt)
    return {'path': str(dest), 'receiptPath': str(receipt_path), 'sha256': receipt['sha256'], 'reused': False}


if __name__ == '__main__':
    try:
        if len(sys.argv) != 2:
            raise ValueError('Expected one checksum-bound multipart request file')
        print(json.dumps(execute(sys.argv[1])))
    except Exception as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
