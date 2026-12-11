"""Local FFmpeg renderer. JSON protocol; all media work runs sequentially with bounded threads."""
import bisect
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


def run(args, timeout=900):
    p = subprocess.run(args, capture_output=True, text=True, timeout=timeout)
    if p.returncode:
        raise ValueError('Media command failed: ' + p.stderr[-2500:])
    return p.stdout


def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1024 * 1024), b''):
            h.update(b)
    return h.hexdigest()


def probe(path, frames=False):
    args = ['ffprobe', '-v', 'error', '-threads', '2', '-show_streams', '-show_format', '-of', 'json']
    if frames:
        args += ['-select_streams', 'v:0', '-show_frames', '-show_entries',
                 'frame=best_effort_timestamp_time,duration_time:stream:format']
    return json.loads(run(args + [str(path)]))


def timeline(data, origin):
    ts = [float(f['best_effort_timestamp_time']) - origin for f in data['frames']]
    if not ts or any(not math.isfinite(t) for t in ts) or any(b <= a for a, b in zip(ts, ts[1:])):
        raise ValueError('Source video has missing or non-monotonic frame timestamps')
    return ts


def nearest(ts, target, interval):
    lo = bisect.bisect_left(ts, interval['min'] - 1e-7)
    hi = bisect.bisect_right(ts, interval['max'] + 1e-7)
    if lo == hi:
        raise ValueError('No source frame boundary in approved safe interval; review required')
    i = bisect.bisect_left(ts, target, lo, hi)
    return min({max(lo, min(hi - 1, i)), max(lo, min(hi - 1, i - 1))}, key=lambda j: (abs(ts[j] - target), ts[j]))


def prepare(data):
    info = probe(data['sourcePath'], True)
    video = info['streams'][0]
    if int(video.get('disposition', {}).get('attached_pic', 0)) or video.get('sample_aspect_ratio', '1:1') not in ('1:1', 'N/A'):
        raise ValueError('Attached-picture or non-square-pixel video needs geometry review')
    if any(abs(float(s.get('rotation', 0))) > 1e-7 for s in video.get('side_data_list', [])):
        raise ValueError('Rotated source needs geometry review before rendering')
    media = data['plan']['media']
    if (video['width'], video['height']) != (media['width'], media['height']):
        raise ValueError('Source geometry differs from analysis')
    origin = media['sourceOriginSeconds']
    ts = timeline(info, origin)
    clips = []
    for cut, planned in zip(data['cuts'], data['plan']['clips'], strict=True):
        if cut['proposal']['rank'] != planned['rank'] or cut['start'] != planned['sourceStart'] or cut['end'] != planned['sourceEnd']:
            raise ValueError('Reframing and cut identities differ')
        a = nearest(ts, cut['start'], cut['startBoundary']['allowedInterval'])
        b = nearest(ts, cut['end'], cut['endBoundary']['allowedInterval'])
        if not 20 - 1e-7 <= ts[b] - ts[a] <= 90 + 1e-7:
            raise ValueError('Quantized duration outside 20–90 seconds; review required')
        clips.append({'rank': planned['rank'], 'sourceStart': ts[a], 'sourceEnd': ts[b],
                      'frameTimes': ts[a:b], 'endBoundaryFrame': ts[b], 'sourceFirstFrame': a,
                      'sourceEndFrameExclusive': b})
    return {'clips': clips, 'width': video['width'], 'height': video['height'],
            'sourceFrameCount': len(ts), 'sourceOriginSeconds': origin}


def frame_layout(clip, source_time, width, height):
    relative = source_time - clip['sourceStart']
    if relative < 0 or relative >= clip['durationSeconds']:
        return {'layout': 'blurred_background', 'reason': 'frame_quantization_padding', 'x': 0, 'y': 0}
    i = bisect.bisect_right([s['start'] for s in clip['segments']], relative) - 1
    s = clip['segments'][i]
    if s['layout'] != 'crop':
        if s['layout'] == 'unavailable':
            raise ValueError('Cannot render unavailable video')
        return {'layout': s['layout'], 'reason': s['reason'], 'x': 0, 'y': 0}
    u = max(0, min(1, (relative - s['start']) / (s['end'] - s['start'])))
    ease = u * u * (3 - 2 * u)
    # Outward integer quantization preserves the complete planned source rectangle.
    cw = min(width, math.ceil(s['fromCrop']['width'] * width - 1e-9) + 1)
    ch = min(height, math.ceil(s['fromCrop']['height'] * height - 1e-9) + 1)
    x = min(width - cw, max(0, math.floor((s['fromCrop']['x'] + (s['toCrop']['x'] - s['fromCrop']['x']) * ease) * width)))
    y = min(height - ch, max(0, math.floor((s['fromCrop']['y'] + (s['toCrop']['y'] - s['fromCrop']['y']) * ease) * height)))
    return {'layout': 'crop', 'reason': s['reason'], 'x': x, 'y': y, 'width': cw, 'height': ch}


def schedule(spec, clip, width, height, output_width):
    layouts = [frame_layout(clip, t, width, height) for t in spec['frameTimes']]
    sizes = {(v['width'], v['height']) for v in layouts if v['layout'] == 'crop'}
    if len(sizes) > 1:
        raise ValueError('Varying crop sizes are unsupported; review required')
    crop_size = next(iter(sizes), (width, height))
    commands = []
    for t, layout in zip(spec['frameTimes'], layouts, strict=True):
        at = t - spec['sourceStart']
        # A tiny early epsilon defeats decimal/time-base representation errors only.
        at = max(0, at - 1e-7)
        commands.append(f"{at:.9f} crop@face x {layout['x']}, crop@face y {layout['y']}, overlay@view x {0 if layout['layout'] == 'crop' else -output_width};")
    return layouts, crop_size, '\n'.join(commands) + '\n'


def verify(path, spec, config, audio_present):
    p = probe(path, True)
    v = p['streams'][0]
    ts = timeline(p, 0)
    expected = [t - spec['sourceStart'] for t in spec['frameTimes']]
    if v['codec_name'] != 'h264' or v['width'] != config['width'] or v['height'] != config['height'] or v.get('pix_fmt') != 'yuv420p' or v.get('sample_aspect_ratio') != '1:1':
        raise ValueError('Encoded geometry/codec differs')
    if len(ts) != len(expected) or any(abs(a - b) > 2e-6 for a, b in zip(ts, expected, strict=True)):
        raise ValueError('Encoded frame count or timestamps differ from selected source frames')
    duration = spec['sourceEnd'] - spec['sourceStart']
    if abs(float(v['duration']) - duration) > .002:
        raise ValueError('Encoded video end differs from the exclusive safe frame boundary')
    streams = probe(path)['streams']
    audio = [s for s in streams if s['codec_type'] == 'audio']
    if len(audio) != int(audio_present):
        raise ValueError('Original audio presence differs')
    if audio and (audio[0]['codec_name'] != 'aac' or abs(float(audio[0]['start_time'])) > .002 or abs(float(audio[0]['duration']) - duration) > .025):
        raise ValueError('Audio start/end is out of sync')
    # Decode every encoded packet, failing on any decoder error.
    run(['ffmpeg', '-v', 'error', '-xerror', '-nostdin', '-threads', '2', '-i', str(path), '-f', 'null', '-'])
    return {'width': v['width'], 'height': v['height'], 'videoCodec': v['codec_name'],
            'audioCodec': audio[0]['codec_name'] if audio else None, 'frameCount': len(ts),
            'videoDuration': float(v['duration']), 'audioDuration': float(audio[0]['duration']) if audio else None,
            'firstFrame': ts[0], 'lastFrame': ts[-1], 'fullDecode': True}


def render(data):
    spec, clip, config = data['spec'], data['clip'], data['config']
    dest = Path(data['outputPath'])
    if dest.exists():
        raise ValueError('Refusing to replace an existing output')
    started = time.monotonic()
    cpu = resource.getrusage(resource.RUSAGE_CHILDREN)
    layouts, (cw, ch), commands = schedule(spec, clip, data['media']['width'], data['media']['height'], config['width'])
    width, height = config['width'], config['height']
    duration = spec['sourceEnd'] - spec['sourceStart']
    with tempfile.TemporaryDirectory(prefix='clipverti-render-') as folder:
        command_path = Path(folder) / 'commands.txt'
        command_path.write_text(commands)
        # Normalize to the declared output format before dynamic crop operations.
        # Odd crop offsets on 10-bit inputs otherwise produce false-colour frames.
        graph = (f"[0:v]format=yuv420p,setpts=PTS-STARTPTS,sendcmd=f='{command_path}',split=3[b][f][c];"
                 f"[b]scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height},gblur=sigma=20[back];"
                 f"[f]scale={width}:{height}:force_original_aspect_ratio=decrease[front];"
                 "[back][front]overlay=(W-w)/2:(H-h)/2:format=auto[base];"
                 f"[c]crop@face={cw}:{ch}:0:0:exact=1,scale={width}:{height}[face];"
                 f"[base][face]overlay@view=x=-{width}:y=0:format=auto,setsar=1,format=yuv420p[v]")
        args = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-xerror', '-nostdin', '-n', '-threads', '2',
                '-ss', f"{spec['sourceStart']:.9f}", '-noautorotate', '-i', data['sourcePath'],
                '-filter_complex_threads', '1', '-filter_complex', graph, '-map', '[v]']
        if data['media']['audioPresent']:
            # Low-rate AAC packets can leave a >25 ms tail when video stops at
            # its measured frame count. Use standard-rate AAC; verification
            # still enforces the original start/end tolerances after encoding.
            args += ['-map', '0:a:0', '-af', 'asetpts=PTS-STARTPTS', '-ar', '48000', '-c:a', 'aac', '-b:a', '128k']
        else:
            args += ['-an']
        args += ['-t', f'{duration:.9f}', '-frames:v', str(len(spec['frameTimes'])),
                 '-c:v', 'libx264', '-preset', config['preset'], '-crf', str(config['crf']),
                 '-threads', '2', '-fps_mode', 'passthrough', '-enc_time_base', '1:1000000',
                 '-video_track_timescale', '1000000', '-map_metadata', '-1', '-map_chapters', '-1',
                 '-movflags', '+faststart', str(dest)]
        run(args)
    metadata = verify(dest, spec, config, data['media']['audioPresent'])
    used = resource.getrusage(resource.RUSAGE_CHILDREN)
    return {'metadata': metadata, 'sha256': sha(dest), 'frameScheduleSha256': hashlib.sha256(commands.encode()).hexdigest(),
            'layoutFrames': {name: sum(v['layout'] == name for v in layouts) for name in ('crop', 'blurred_background')},
            'metrics': {'elapsedSeconds': time.monotonic() - started,
                        'cpuSeconds': used.ru_utime + used.ru_stime - cpu.ru_utime - cpu.ru_stime,
                        'gpuSeconds': 0, 'billedUSD': 0}}


def main():
    os.nice(10)
    data = json.load(sys.stdin)
    action = data['action']
    if action == 'prepare':
        result = prepare(data)
    elif action == 'render':
        result = render(data)
    elif action == 'verify':
        result = verify(data['outputPath'], data['spec'], data['config'], data['media']['audioPresent'])
    else:
        raise ValueError('Unknown render action')
    print(json.dumps(result, allow_nan=False))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
