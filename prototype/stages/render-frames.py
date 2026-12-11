"""Plan source-frame cuts, retaining per-candidate review outcomes for corpus evaluation."""
import json
import os
import sys

from render import nearest, probe, timeline


def timestamped_prefix(info, origin):
    frames = info['frames']
    first_missing = next((i for i, frame in enumerate(frames)
                          if frame.get('best_effort_timestamp_time') is None), len(frames))
    if any(frame.get('best_effort_timestamp_time') is not None for frame in frames[first_missing:]):
        raise ValueError('Missing timestamp inside the source frame timeline')
    if not first_missing:
        raise ValueError('Source has no timestamped frame prefix')
    # Keep original indexes and measured timestamps. Never interpolate the untimed tail.
    return timeline({'frames': frames[:first_missing]}, origin), len(frames) - first_missing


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
    ts, excluded_tail = timestamped_prefix(info, origin)
    clips, reviews = [], []
    for cut, planned in zip(data['cuts'], data['plan']['clips'], strict=True):
        if cut['proposal']['rank'] != planned['rank'] or cut['start'] != planned['sourceStart'] or cut['end'] != planned['sourceEnd']:
            raise ValueError('Reframing and cut identities differ')
        rank = planned['rank']
        if planned['qualityStatus'] != 'ready':
            reviews.append({'rank': rank, 'reason': 'unavailable_video'})
            continue
        if excluded_tail and (cut['start'] > ts[-1] or cut['end'] > ts[-1]):
            reviews.append({'rank': rank, 'reason': 'untimed_source_tail'})
            continue
        try:
            a = nearest(ts, cut['start'], cut['startBoundary']['allowedInterval'])
            b = nearest(ts, cut['end'], cut['endBoundary']['allowedInterval'])
        except ValueError as error:
            if not str(error).startswith('No source frame boundary'):
                raise
            reviews.append({'rank': rank, 'reason': 'no_source_frame_in_safe_interval'})
            continue
        if not 20 - 1e-7 <= ts[b] - ts[a] <= 90 + 1e-7:
            reviews.append({'rank': rank, 'reason': 'quantized_duration_outside_limits'})
            continue
        clips.append({'rank': rank, 'sourceStart': ts[a], 'sourceEnd': ts[b], 'frameTimes': ts[a:b],
                      'endBoundaryFrame': ts[b], 'sourceFirstFrame': a, 'sourceEndFrameExclusive': b})
    return {'clips': clips, 'reviews': reviews, 'width': video['width'], 'height': video['height'],
            'sourceFrameCount': len(info['frames']), 'sourceOriginSeconds': origin,
            'timestampedSourceFrameCount': len(ts), 'excludedUntimedTailFrames': excluded_tail}


if __name__ == '__main__':
    try:
        os.nice(10)
        print(json.dumps(prepare(json.load(sys.stdin)), allow_nan=False))
    except Exception as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
