"""Render short diagnostic crop/fallback previews, not the production clip-render stage."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess


def checksum(path):
    digest = hashlib.sha256()
    with Path(path).open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


def command(args):
    result = subprocess.run(args, check=False, capture_output=True, text=True, timeout=120)
    if result.returncode:
        raise RuntimeError(result.stderr[-3000:])
    return result.stdout


def find_run(plan, layout, minimum):
    best = None
    for clip in plan['clips']:
        run = []
        for segment in clip['segments']:
            if segment['layout'] != layout or (run and segment['shotIndex'] != run[-1]['shotIndex']):
                run = []
            if segment['layout'] == layout:
                run.append(segment)
            if run and run[-1]['end'] - run[0]['start'] >= minimum:
                # Favor observable pan movement for the crop diagnostic.
                motion = abs(run[-1]['toCrop']['x'] - run[0]['fromCrop']['x']) if layout == 'crop' else 0
                if best is None or motion > best[2]:
                    best = (clip, list(run), motion)
    if best is None:
        raise ValueError('No sufficiently long diagnostic run for ' + layout)
    return best[:2]


def expression(segments, origin, axis, dimension):
    result = str(segments[-1]['toCrop'][axis] * dimension)
    for segment in reversed(segments):
        start, end = segment['start'] - origin, segment['end'] - origin
        u = f'max(0,min(1,(t-({start:.12f}))/({end - start:.12f})))'
        ease = f'(({u})*({u})*(3-2*({u})))'
        a, b = segment['fromCrop'][axis] * dimension, segment['toCrop'][axis] * dimension
        value = f'({a:.12f}+({b - a:.12f})*{ease})'
        result = f'if(lt(t,{end:.12f}),{value},{result})'
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('plan')
    parser.add_argument('source')
    parser.add_argument('output_directory')
    args = parser.parse_args()
    plan = json.loads(Path(args.plan).read_text())
    if checksum(args.source) != plan['sourceSha256']:
        raise ValueError('Preview source checksum differs from the planned original source')
    output = Path(args.output_directory)
    output.mkdir(parents=True, exist_ok=True, mode=0o700)
    rows = []
    for layout, minimum in [('crop', 3.), ('blurred_background', 1.)]:
        clip, segments = find_run(plan, layout, minimum)
        origin = segments[0]['start']
        duration = min(5., segments[-1]['end'] - origin)
        selected = [s for s in segments if s['start'] < origin + duration]
        source_start = clip['sourceStart'] + origin
        path = output / (layout + '.mp4')
        base = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-nostdin', '-n', '-threads', '2',
                '-ss', str(source_start), '-i', args.source, '-t', str(duration)]
        if layout == 'crop':
            width = selected[0]['fromCrop']['width'] * plan['media']['width']
            height = selected[0]['fromCrop']['height'] * plan['media']['height']
            x = expression(selected, origin, 'x', plan['media']['width'])
            y = expression(selected, origin, 'y', plan['media']['height'])
            filters = f"setpts=PTS-STARTPTS,crop=w={width}:h={height}:x='{x}':y='{y}':exact=1,scale=360:640,fps=15,setsar=1"
            filters_args = ['-vf', filters]
        else:
            filters = ('[0:v]setpts=PTS-STARTPTS,split=2[bg][fg];'
                       '[bg]scale=360:640:force_original_aspect_ratio=increase,crop=360:640,gblur=sigma=20[back];'
                       '[fg]scale=360:640:force_original_aspect_ratio=decrease[front];'
                       '[back][front]overlay=(W-w)/2:(H-h)/2:format=auto,fps=15,setsar=1[v]')
            filters_args = ['-filter_complex_threads', '1', '-filter_complex', filters, '-map', '[v]']
        command(base + filters_args + ['-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24',
                '-pix_fmt', 'yuv420p', '-threads', '2', str(path)])
        probe = json.loads(command(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                                   'stream=width,height,duration,nb_frames', '-of', 'json', str(path)]))['streams'][0]
        if probe['width'] != 360 or probe['height'] != 640 or abs(float(probe['duration']) - duration) > .15:
            raise ValueError('Diagnostic output dimensions/duration differ')
        image_path = output / (layout + '.png')
        command(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-nostdin', '-n', '-ss', str(duration / 2),
                 '-i', str(path), '-frames:v', '1', '-update', '1', str(image_path)])
        rows.append({'layout': layout, 'sourceStart': source_start, 'durationSeconds': duration,
                     'path': str(path.resolve()), 'sha256': checksum(path), 'probe': probe,
                     'imagePath': str(image_path.resolve())})
    receipt = {'planPath': str(Path(args.plan).resolve()), 'planSha256': checksum(args.plan),
               'sourceSha256': plan['sourceSha256'], 'outputs': rows,
               'scope': 'Short diagnostic previews only; no captions, audio edits, or production rendering stage.'}
    receipt_path = output / 'verification.json'
    receipt_path.write_text(json.dumps(receipt, indent=2) + '\n')
    print(json.dumps({'verificationPath': str(receipt_path.resolve()), 'outputs': rows}))


if __name__ == '__main__':
    main()
