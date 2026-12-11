import copy
import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('render_frames', Path(__file__).with_name('render-frames.py'))
planner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(planner)


def data_for(starts, ends, intervals=None):
    clips = [{'rank': i + 1, 'sourceStart': a, 'sourceEnd': b, 'qualityStatus': 'ready'} for i, (a, b) in enumerate(zip(starts, ends))]
    cuts = [{'proposal': {'rank': c['rank']}, 'start': c['sourceStart'], 'end': c['sourceEnd'],
             'startBoundary': {'allowedInterval': {'min': c['sourceStart'], 'max': c['sourceStart']}},
             'endBoundary': {'allowedInterval': {'min': c['sourceEnd'], 'max': c['sourceEnd']}}} for c in clips]
    if intervals:
        for cut, bounds in zip(cuts, intervals):
            cut['startBoundary']['allowedInterval'] = {'min': bounds[0], 'max': bounds[1]}
            cut['endBoundary']['allowedInterval'] = {'min': bounds[2], 'max': bounds[3]}
    return {'sourcePath': '/fixture/video', 'plan': {'media': {'width': 320, 'height': 180, 'sourceOriginSeconds': 0}, 'clips': clips}, 'cuts': cuts}


class FramePlanningTests(unittest.TestCase):
    def setUp(self):
        self.info = {'streams': [{'width': 320, 'height': 180, 'sample_aspect_ratio': '1:1'}],
                     'frames': [{'best_effort_timestamp_time': str(i / 10)} for i in range(220)]}

    def test_retains_one_review_and_one_exact_frame_plan_without_changing_input(self):
        data = data_for([.125, .1], [20.125, 20.1]); original = copy.deepcopy(data)
        with patch.object(planner, 'probe', return_value=self.info) as probe:
            result = planner.prepare(data)
        self.assertEqual(probe.call_count, 1)
        self.assertEqual(data, original)
        self.assertEqual(result['reviews'], [{'rank': 1, 'reason': 'no_source_frame_in_safe_interval'}])
        self.assertEqual([c['rank'] for c in result['clips']], [2])
        self.assertEqual(len(result['clips'][0]['frameTimes']), 200)

    def test_classifies_duration_and_unavailable_video_without_inventing_frames(self):
        data = data_for([.08, .1], [20.08, 20.1], [(.08, .11, 20., 20.09), (.1, .1, 20.1, 20.1)])
        data['plan']['clips'][1]['qualityStatus'] = 'needs_review'
        with patch.object(planner, 'probe', return_value=self.info):
            result = planner.prepare(data)
        self.assertEqual(result['clips'], [])
        self.assertEqual(result['reviews'], [{'rank': 1, 'reason': 'quantized_duration_outside_limits'}, {'rank': 2, 'reason': 'unavailable_video'}])

    def test_invalid_source_geometry_and_identity_still_fail(self):
        data = data_for([.1], [20.1]); data['plan']['clips'][0]['rank'] = 2
        with patch.object(planner, 'probe', return_value=self.info):
            with self.assertRaisesRegex(ValueError, 'identities differ'):
                planner.prepare(data)
        data = data_for([.1], [20.1]); data['plan']['media']['width'] = 640
        with patch.object(planner, 'probe', return_value=self.info):
            with self.assertRaisesRegex(ValueError, 'geometry differs'):
                planner.prepare(data)

    def test_excludes_only_untimed_tail_and_rejects_cuts_needing_it(self):
        info = copy.deepcopy(self.info)
        info['frames'].append({'duration_time': '.1'})
        original = copy.deepcopy(info)
        with patch.object(planner, 'probe', return_value=info):
            result = planner.prepare(data_for([.1, 1.9], [20.1, 22.0]))
        self.assertEqual(info, original)
        self.assertEqual(result['sourceFrameCount'], 221)
        self.assertEqual(result['timestampedSourceFrameCount'], 220)
        self.assertEqual(result['excludedUntimedTailFrames'], 1)
        self.assertEqual(result['clips'][0]['frameTimes'], [i / 10 for i in range(1, 201)])
        self.assertEqual(result['clips'][0]['sourceFirstFrame'], 1)
        self.assertEqual(result['reviews'], [{'rank': 2, 'reason': 'untimed_source_tail'}])

    def test_refuses_interior_gaps_empty_prefix_and_nonmonotonic_timestamps(self):
        interior = copy.deepcopy(self.info)
        del interior['frames'][10]['best_effort_timestamp_time']
        nonmonotonic = copy.deepcopy(self.info)
        nonmonotonic['frames'][10]['best_effort_timestamp_time'] = '0.9'
        for info in [interior, nonmonotonic, {'frames': []}, {'frames': [{}]}]:
            with self.assertRaises(ValueError):
                planner.timestamped_prefix(info, 0)


if __name__ == '__main__':
    unittest.main()
