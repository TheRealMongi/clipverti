import math
import sys
import unittest
from reframe import run, contains, interpolate


def face(x=.4, width=.12):
    return {'x': x, 'y': .2, 'width': width, 'height': .3, 'confidence': .95}


def fixture(positions=None, duration=4):
    positions = positions if positions is not None else [.4] * (duration * 2)
    return {'schemaVersion': 1, 'stage': 'reframing', 'inputId': 'TEST', 'sourceSha256': 'a' * 64,
            'analysisSha256': 'b' * 64, 'snappingSha256': 'c' * 64, 'transcriptSha256': 'd' * 64,
            'durationSeconds': duration, 'config': {'workerVersion': 1, 'workerSha256': 'e' * 64,
            'pythonVersion': sys.version.split()[0], 'faceMargin': .1, 'maxPanPerSecond': .2,
            'smoothingSeconds': .4, 'maxObservationAgeSeconds': .501, 'reacquireObservations': 2, 'minConfidence': .8},
            'media': {'width': 1280, 'height': 720, 'videoEndSeconds': duration},
            'shots': [{'start': 0, 'end': duration}],
            'faceSamples': [{'time': i / 2, 'faces': [] if x is None else [face(x)], 'truncated': False}
                            for i, x in enumerate(positions)],
            'clips': [{'rank': 1, 'start': 0, 'end': duration}]}


class ReframeTests(unittest.TestCase):
    def test_static_face_geometry_and_full_coverage(self):
        request = fixture()
        clip = run(request)['clips'][0]
        self.assertEqual(clip['segments'][0]['start'], 0)
        self.assertEqual(clip['segments'][-1]['end'], 4)
        for segment in clip['segments']:
            self.assertEqual(segment['layout'], 'crop')
            crop = segment['fromCrop']
            self.assertAlmostEqual(crop['width'] * 1280 / (crop['height'] * 720), 9 / 16)
            self.assertTrue(contains(crop, face(), .1))

    def test_moving_face_smoothstep_stays_in_frame_and_speed_bounded(self):
        request = fixture([.2 + i * .02 for i in range(8)])
        segments = run(request)['clips'][0]['segments']
        self.assertGreater(segments[-1]['fromCrop']['x'], segments[0]['fromCrop']['x'])
        for segment in segments:
            self.assertEqual(segment['layout'], 'crop')
            a, b = segment['fromCrop'], segment['toCrop']
            for i in range(101):
                u = i / 100
                c = interpolate(a, b, u * u * (3 - 2 * u))
                f = interpolate(segment['faceStart'], segment['faceEnd'], u)
                self.assertTrue(contains(c, f, .1))
                self.assertGreaterEqual(c['x'], 0)
                self.assertLessEqual(c['x'] + c['width'], 1)
                velocity = abs(b['x'] - a['x']) * 6 * u * (1 - u) / (segment['end'] - segment['start'])
                self.assertLessEqual(velocity, .2 + 1e-9)

    def test_missing_face_uses_full_frame_fallback_and_stable_reacquisition(self):
        segments = run(fixture([.4, None, .4, .4, .4, .4, .4, .4]))['clips'][0]['segments']
        self.assertEqual(segments[1]['layout'], 'blurred_background')
        self.assertEqual(segments[2]['reason'], 'reacquiring')
        self.assertEqual(segments[3]['layout'], 'crop')
        result = run(fixture([None] * 8))
        self.assertTrue(all(s['layout'] == 'blurred_background' for s in result['clips'][0]['segments']))
        self.assertEqual(result['fallback']['foreground'], 'contain_full_frame')

    def test_ambiguous_faces_and_truncated_detector_do_not_guess_identity(self):
        request = fixture()
        request['faceSamples'][0]['faces'].append(face(.7))
        request['faceSamples'][1]['truncated'] = True
        segments = run(request)['clips'][0]['segments']
        self.assertEqual(segments[0]['reason'], 'ambiguous_faces')
        self.assertEqual(segments[1]['reason'], 'ambiguous_faces')

    def test_face_larger_than_vertical_crop_keeps_whole_frame(self):
        request = fixture()
        for sample in request['faceSamples']:
            sample['faces'] = [face(.2, .5)]
        self.assertTrue(all(s['reason'] == 'face_does_not_fit' for s in run(request)['clips'][0]['segments']))

    def test_abrupt_motion_falls_back_instead_of_cropping_the_face(self):
        segments = run(fixture([.1, .75, .75, .75, .75, .75, .75, .75]))['clips'][0]['segments']
        self.assertTrue(any(s['reason'] == 'pan_not_safe' for s in segments))
        self.assertTrue(all(s['layout'] != 'crop' or contains(s['fromCrop'], s['faceStart'], .1) for s in segments))

    def test_shot_boundary_resets_without_interpolating_across_the_cut(self):
        request = fixture([.1, .1, .1, .75, .75, .75, .75, .75])
        request['shots'] = [{'start': 0, 'end': 1.25}, {'start': 1.25, 'end': 4}]
        segments = run(request)['clips'][0]['segments']
        self.assertTrue(any(s['start'] == 1.25 for s in segments))
        for s in segments:
            self.assertFalse(s['start'] < 1.25 < s['end'])
            if s['end'] == 1.25 and s['layout'] == 'crop':
                self.assertEqual(s['fromCrop'], s['toCrop'])
        self.assertEqual(next(s for s in segments if s['start'] == 1.25)['layout'], 'blurred_background')

    def test_video_tail_is_flagged_without_inventing_frames(self):
        request = fixture()
        request['media']['videoEndSeconds'] = 2.3
        request['faceSamples'] = request['faceSamples'][:5]
        clip = run(request)['clips'][0]
        self.assertEqual(clip['qualityStatus'], 'needs_review')
        self.assertEqual(next(s for s in clip['segments'] if s['start'] == 2.3)['layout'], 'unavailable')

    def test_portrait_geometry_preserves_exact_vertical_aspect(self):
        request = fixture()
        request['media'].update(width=720, height=1280)
        for s in run(request)['clips'][0]['segments']:
            self.assertAlmostEqual(s['fromCrop']['width'], 1)
            self.assertAlmostEqual(s['fromCrop']['height'], 1)

    def test_tall_source_tracks_vertical_motion_without_leaving_the_frame(self):
        request = fixture()
        request['media'].update(width=720, height=2000)
        for i, sample in enumerate(request['faceSamples']):
            sample['faces'][0].update(y=.05 + i * .04, height=.15)
        segments = run(request)['clips'][0]['segments']
        self.assertTrue(all(s['layout'] == 'crop' for s in segments))
        self.assertGreater(segments[-1]['fromCrop']['y'], segments[0]['fromCrop']['y'])
        for s in segments:
            self.assertTrue(contains(s['fromCrop'], s['faceStart'], .1))
            self.assertAlmostEqual(s['fromCrop']['width'] * 720 / (s['fromCrop']['height'] * 2000), 9 / 16)

    def test_missing_observation_interval_expires_instead_of_extrapolating_a_face(self):
        request = fixture()
        request['faceSamples'] = request['faceSamples'][:1]
        segments = run(request)['clips'][0]['segments']
        self.assertEqual(segments[0]['end'], .501)
        self.assertEqual(segments[1]['start'], .501)
        self.assertEqual(segments[1]['reason'], 'no_fresh_observation')
        self.assertEqual(segments[1]['layout'], 'blurred_background')


if __name__ == '__main__':
    unittest.main()
