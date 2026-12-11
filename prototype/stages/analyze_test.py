import math
import unittest
from analyze import Events, normalized_faces, video_stream_end


class AnalysisTests(unittest.TestCase):
    def test_video_duration_language_tags_and_audio_tail(self):
        video = {'tags': {'DURATION-eng': '00:42:08.109000000'}}
        self.assertEqual(video_stream_end(video, 0, 2529.088), 2528.109)
        self.assertAlmostEqual(2529.088 - video_stream_end(video, 0, 2529.088), .979)
        self.assertEqual(video_stream_end({'tags': {'DURATION': '00:00:02.5'}}, 0, 3), 2.5)
        self.assertEqual(video_stream_end({'tags': {'duration-fra': '00:00:02.5'}}, .5, 3), 2)
        self.assertEqual(video_stream_end({'duration': '2', 'start_time': '1'}, .5, 3), 2.5)
        self.assertEqual(video_stream_end({'duration': '4'}, 0, 3), 3)
        self.assertEqual(video_stream_end({'tags': {'title': 'unrelated'}}, 0, 3), 3)
        self.assertEqual(video_stream_end({'tags': {'DURATION': '00:00:02', 'DURATION-eng': '00:00:02'}}, 0, 3), 2)

    def test_invalid_or_conflicting_video_duration_is_rejected(self):
        for tags in [{'DURATION-eng': 'garbage'}, {'DURATION-eng': '00:60:00'},
                     {'DURATION-eng': '00:00:00'}, {'DURATION-eng': 2},
                     {'DURATION': '00:00:02', 'DURATION-eng': '00:00:01'}]:
            with self.subTest(tags=tags), self.assertRaises(ValueError):
                video_stream_end({'tags': tags}, 0, 3)
        for duration in ['nan', 'inf', '-1', '0']:
            with self.subTest(duration=duration), self.assertRaises(ValueError):
                video_stream_end({'duration': duration}, 0, 3)

    def test_cut_partition_and_trailing_silence(self):
        events = Events(3.)
        events.line('[Parsed_scdet_1] lavfi.scd.score: 20.5, lavfi.scd.time: 1.25\n')
        events.line('[silencedetect] silence_start: 2\n')
        self.assertEqual(events.finish(True), [
            {'start': 0., 'end': 1.25, 'cutScore': None},
            {'start': 1.25, 'end': 3., 'cutScore': 20.5}])
        self.assertEqual(events.silences, [{'start': 2., 'end': 3.}])

    def test_audio_end_is_clamped_and_no_audio_means_silence(self):
        events = Events(3.)
        events.line('[silencedetect] silence_start: -0.02\n')
        events.line('[silencedetect] silence_end: 3.001 | silence_duration: 3.021\n')
        self.assertEqual(events.silences, [{'start': 0., 'end': 3.}])
        other = Events(3.)
        other.finish(False)
        self.assertEqual(other.silences, [{'start': 0., 'end': 3.}])
        with self.assertRaises(ValueError):
            Events(3.).line('[silencedetect] silence_end: 1\n')

    def test_source_timestamps_and_invalid_sequence(self):
        events = Events(3.)
        events.line('[Parsed_showinfo_3 @ 0x0] n: 0 pts: 0 pts_time:0 duration: 1\n')
        events.line('[Parsed_showinfo_3 @ 0x0] n: 1 pts: 1 pts_time:0.5 duration: 1\n')
        self.assertEqual(events.times, [0., .5])
        with self.assertRaises(ValueError):
            events.line('[Parsed_showinfo_3 @ 0x0] n: 3 pts: 3 pts_time:1.5 duration: 1\n')

    def test_structured_metadata_is_independent_of_interleaved_console_logs(self):
        events = Events(125.)
        events.line('frame:0 pts:118 pts_time:59\n')
        events.line('frame:1 pts:119 pts_time:59.5\n')
        events.line('lavfi.silence_start=59.52\n')
        events.line('lavfi.silence_end=60.544\n')
        self.assertEqual(events.times, [59., 59.5])
        self.assertEqual(events.silences, [{'start': 59.52, 'end': 60.544}])

    def test_faces_are_clipped_and_empty_frames_stay_empty(self):
        boxes, truncated = normalized_faces([[-10, -5, 30, 20, .9], [200, 0, 10, 10, .99],
                                             [0, 0, 20, 20, .2]], 100, 50, .8, 20)
        self.assertFalse(truncated)
        self.assertEqual(boxes, [{'x': 0., 'y': 0., 'width': .2, 'height': .3, 'confidence': .9}])
        self.assertEqual(normalized_faces([], 100, 50, .8, 20), ([], False))
        with self.assertRaises(ValueError):
            normalized_faces([[0, 0, math.nan, 10, .9]], 100, 50, .8, 20)
        self.assertTrue(normalized_faces([[0, 0, 10, 10, .9]] * 21, 100, 50, .8, 20)[1])


if __name__ == '__main__':
    unittest.main()
