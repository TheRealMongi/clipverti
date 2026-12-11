"""Build deterministic 9:16 crop paths from saved face observations; no model calls."""
import bisect
import json
import math
import sys
import time


def padded(face, margin):
    return (max(0., face['x'] - face['width'] * margin),
            max(0., face['y'] - face['height'] * margin),
            min(1., face['x'] + face['width'] * (1 + margin)),
            min(1., face['y'] + face['height'] * (1 + margin)))


def contains(crop, face, margin):
    left, top, right, bottom = padded(face, margin)
    return (crop['x'] <= left + 1e-9 and crop['y'] <= top + 1e-9
            and crop['x'] + crop['width'] >= right - 1e-9
            and crop['y'] + crop['height'] >= bottom - 1e-9)


def interpolate(a, b, fraction):
    return {key: a[key] + (b[key] - a[key]) * fraction for key in a}


def critical_fractions(crop_a, crop_b, face_a, face_b, margin):
    """Extrema of cubic crop edges versus linearly estimated, source-clipped face edges."""
    crop_edges = lambda c: [c['x'], c['y'], c['x'] + c['width'], c['y'] + c['height']]
    face_edges = lambda f: [f['x'] - f['width'] * margin, f['y'] - f['height'] * margin,
                            f['x'] + f['width'] * (1 + margin), f['y'] + f['height'] * (1 + margin)]
    points = {0., 1.}
    for a, b, fa, fb in zip(crop_edges(crop_a), crop_edges(crop_b), face_edges(face_a), face_edges(face_b)):
        dc, df = b - a, fb - fa
        if abs(dc) > 1e-15:
            discriminant = 1 - 2 * df / (3 * dc)
            if discriminant >= 0:
                for u in ((1 - math.sqrt(discriminant)) / 2, (1 + math.sqrt(discriminant)) / 2):
                    if 0 < u < 1:
                        points.add(u)
        if abs(df) > 1e-15:
            for boundary in (0., 1.):
                u = (boundary - fa) / df
                if 0 < u < 1:
                    points.add(u)
    return sorted(points)


def plan_clip(request, clip):
    config, media = request['config'], request['media']
    samples, shots = request['faceSamples'], request['shots']
    sample_times = [sample['time'] for sample in samples]
    shot_times = [shot['start'] for shot in shots]
    start, end = clip['start'], clip['end']
    video_end = media.get('videoEndSeconds', request['durationSeconds'])
    width_pixels = min(media['width'], media['height'] * 9 / 16)
    crop_width, crop_height = width_pixels / media['width'], width_pixels * 16 / 9 / media['height']
    expiry_times = []
    for i, t in enumerate(sample_times):
        next_time = sample_times[i + 1] if i + 1 < len(sample_times) else video_end
        if next_time - t > config['maxObservationAgeSeconds']:
            expiry_times.append(t + config['maxObservationAgeSeconds'])
    points = sorted(set([start, end] + [t for t in sample_times + shot_times + expiry_times + [video_end] if start < t < end]))
    states = []
    previous_shot = None
    center = None
    stable = 0
    last_observation = None
    lost = False
    previous_time = start
    for t in points:
        # The terminal point is an interpolation endpoint, not a fabricated source frame.
        lookup = math.nextafter(t, -math.inf) if t == end else t
        shot = max(0, bisect.bisect_right(shot_times, lookup) - 1)
        reset = shot != previous_shot
        if reset:
            center, stable, last_observation, lost = None, 0, None, False
        dt = max(0., t - previous_time)
        previous_time, previous_shot = t, shot
        state = {'time': t, 'shotIndex': shot, 'layout': 'blurred_background',
                 'reason': 'no_face', 'crop': None, 'face': None, 'observedAt': None}
        if lookup >= video_end:
            state.update(layout='unavailable', reason='video_ended')
            states.append(state)
            continue
        sample_index = bisect.bisect_right(sample_times, lookup) - 1
        sample = samples[sample_index] if sample_index >= 0 else None
        if (sample is None or sample['time'] < shots[shot]['start']
                or lookup - sample['time'] >= config['maxObservationAgeSeconds'] - 1e-12):
            lost, stable = True, 0
            state['reason'] = 'no_fresh_observation'
            states.append(state)
            continue
        faces = [face for face in sample['faces'] if face['confidence'] >= config['minConfidence']]
        if sample['truncated'] or len(faces) != 1:
            lost, stable = True, 0
            state['reason'] = 'ambiguous_faces' if sample['truncated'] or len(faces) > 1 else 'no_face'
            states.append(state)
            continue
        face = faces[0]
        state.update(face=face, observedAt=sample['time'])
        if sample['time'] != last_observation:
            stable += 1
            last_observation = sample['time']
        left, top, right, bottom = padded(face, config['faceMargin'])
        if right - left > crop_width or bottom - top > crop_height:
            lost, stable = True, 0
            state['reason'] = 'face_does_not_fit'
            states.append(state)
            continue
        target = [min(1 - crop_width / 2, max(crop_width / 2, (left + right) / 2)),
                  min(1 - crop_height / 2, max(crop_height / 2, (top + bottom) / 2 + crop_height * .12))]
        if center is None:
            center = target
        else:
            alpha = 1 - math.exp(-dt / config['smoothingSeconds'])
            # Smoothstep interpolation has peak slope 1.5, so reserve that factor here.
            limit = config['maxPanPerSecond'] * dt / 1.5
            center = [old + max(-limit, min(limit, (desired - old) * alpha))
                      for old, desired in zip(center, target)]
        crop = {'x': center[0] - crop_width / 2, 'y': center[1] - crop_height / 2,
                'width': crop_width, 'height': crop_height}
        if not contains(crop, face, config['faceMargin']):
            lost = True
            state['reason'] = 'pan_not_safe'
        elif lost and stable < config['reacquireObservations']:
            state['reason'] = 'reacquiring'
        else:
            state.update(layout='crop', reason='single_visible_face', crop=crop)
            lost = False
        states.append(state)
    segments = []
    for a, b in zip(states, states[1:]):
        segment = {'start': a['time'] - start, 'end': b['time'] - start, 'shotIndex': a['shotIndex'],
                   'layout': a['layout'], 'reason': a['reason'], 'fromCrop': a['crop'], 'toCrop': a['crop'],
                   'faceStart': a['face'], 'faceEnd': a['face'],
                   'observationStart': a['observedAt'], 'observationEnd': a['observedAt']}
        if a['layout'] == 'crop' and b['layout'] == 'crop' and a['shotIndex'] == b['shotIndex']:
            segment.update(toCrop=b['crop'], faceEnd=b['face'], observationEnd=b['observedAt'])
            # Check the planned interpolated face path as well as both observations.
            for u in critical_fractions(a['crop'], b['crop'], a['face'], b['face'], config['faceMargin']):
                ease = u * u * (3 - 2 * u)
                crop = interpolate(a['crop'], b['crop'], ease)
                face = interpolate(a['face'], b['face'], u)
                if not contains(crop, face, config['faceMargin']):
                    segment.update(layout='blurred_background', reason='interpolation_not_safe', fromCrop=None, toCrop=None)
                    break
        segments.append(segment)
    # Offline look-ahead may remove a brief crop, but never hold one through lost evidence.
    minimum = config.get('minCropRunSeconds', 0)
    i = 0
    while i < len(segments):
        j = i + 1
        while j < len(segments) and segments[j]['layout'] == segments[i]['layout']:
            j += 1
        if (segments[i]['layout'] == 'crop'
                and segments[j - 1]['end'] - segments[i]['start'] < minimum - 1e-8):
            for segment in segments[i:j]:
                segment.update(layout='blurred_background', reason='short_crop_run', fromCrop=None, toCrop=None)
        i = j
    return {'rank': clip['rank'], 'sourceStart': start, 'sourceEnd': end, 'durationSeconds': end - start,
            'segments': segments, 'qualityStatus': 'needs_review' if any(s['layout'] == 'unavailable' for s in segments) else 'ready'}


def run(request):
    started, cpu = time.perf_counter(), time.process_time()
    clips = [plan_clip(request, clip) for clip in request['clips']]
    identity = {key: request[key] for key in ('schemaVersion', 'stage', 'inputId', 'sourceSha256',
                                            'analysisSha256', 'snappingSha256', 'transcriptSha256', 'durationSeconds', 'config')}
    return {**identity, 'media': request['media'], 'clips': clips,
            'interpolation': 'smoothstep_within_shot_only',
            'fallback': {'background': 'cover_blur', 'foreground': 'contain_full_frame', 'blurSigma': 20},
            'subjectBasis': 'single_visible_face_only; no verified audio-speaker identity',
            'runtime': {'python': sys.version.split()[0]},
            'metrics': {'elapsedSeconds': time.perf_counter() - started, 'cpuSeconds': time.process_time() - cpu,
                        'gpuSeconds': 0, 'billedUSD': 0}}


if __name__ == '__main__':
    try:
        result = run(json.load(sys.stdin))
        print(json.dumps(result, allow_nan=False, separators=(',', ':')))
    except Exception as error:
        print('Reframing worker failed: ' + str(error), file=sys.stderr)
        sys.exit(1)
