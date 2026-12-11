from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import render


def fixture_clip():
    crop_a = {'x': .05, 'y': 0, 'width': .31640625, 'height': 1}
    crop_b = {**crop_a, 'x': .6}
    def segment(start, end, layout, crop=None):
        return {'start': start, 'end': end, 'layout': layout, 'reason': 'single_visible_face' if crop else 'no_face',
                'fromCrop': crop, 'toCrop': crop}
    return {'rank': 1, 'sourceStart': .1, 'sourceEnd': 20.1, 'durationSeconds': 20,
            'segments': [segment(0, 5, 'crop', crop_a), segment(5, 10, 'blurred_background'),
                         segment(10, 20, 'crop', crop_b)]}


class RenderTests(unittest.TestCase):
    def test_native_8_and_10_bit_dynamic_crop_colour(self):
        import subprocess
        for pixel_format in ['yuv420p', 'yuv420p10le']:
            with self.subTest(pixel_format=pixel_format), tempfile.TemporaryDirectory(prefix='clipverti-render-colour-') as folder:
                source, dest = Path(folder) / 'source.mkv', Path(folder) / 'out.mp4'
                render.run(['ffmpeg', '-v', 'error', '-nostdin', '-n', '-f', 'lavfi', '-i',
                            'color=c=red:s=320x180:r=10:d=21,drawbox=x=160:y=0:w=160:h=180:color=blue:t=fill',
                            '-vf', f'format={pixel_format}', '-c:v', 'ffv1', '-level', '3', '-threads', '2', str(source)])
                clip = fixture_clip()
                # Odd crop coordinates exercise the failure observed with the 10-bit source.
                crop = {**clip['segments'][0]['fromCrop'], 'x': 33 / 320}
                clip['segments'][0].update(fromCrop=crop, toCrop=crop)
                media = {'width': 320, 'height': 180, 'audioPresent': False, 'sourceOriginSeconds': 0}
                cut = {'proposal': {'rank': 1}, 'start': .1, 'end': 20.1,
                       'startBoundary': {'allowedInterval': {'min': .1, 'max': .1}},
                       'endBoundary': {'allowedInterval': {'min': 20.1, 'max': 20.1}}}
                spec = render.prepare({'sourcePath': str(source), 'plan': {'media': media, 'clips': [clip]}, 'cuts': [cut]})['clips'][0]
                result = render.render({'sourcePath': str(source), 'outputPath': str(dest), 'spec': spec,
                                        'clip': clip, 'config': {'width': 180, 'height': 320, 'crf': 20, 'preset': 'fast'}, 'media': media})
                self.assertEqual(result['metadata']['frameCount'], 200)
                def pixel(at, x=89, y=159):
                    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-threads', '2', '-ss', str(at), '-i', str(dest),
                                                   '-vf', f'crop=2:2:{x}:{y},format=rgb24', '-frames:v', '1', '-f', 'rawvideo', '-'])
                    return tuple(raw[:3])
                red, blue = pixel(1), pixel(11)
                self.assertGreater(red[0], 230); self.assertLess(red[1], 20); self.assertLess(red[2], 20)
                self.assertGreater(blue[2], 230); self.assertLess(blue[0], 20); self.assertLess(blue[1], 20)
                # The intervening wide-layout frame must retain both source colours.
                left, right = pixel(6, 45), pixel(6, 135)
                self.assertGreater(left[0], 230); self.assertLess(left[2], 20)
                self.assertGreater(right[2], 230); self.assertLess(right[0], 20)

    def test_native_low_rate_and_standard_audio_keep_measured_video_end(self):
        for sample_rate in [22050, 48000]:
            with self.subTest(sample_rate=sample_rate), tempfile.TemporaryDirectory(prefix='clipverti-audio-end-') as folder:
                source, dest = Path(folder) / 'source.mkv', Path(folder) / 'out.mp4'
                render.run(['ffmpeg', '-v', 'error', '-nostdin', '-n', '-f', 'lavfi', '-i',
                            'testsrc2=s=160x90:r=15000/1001:d=47', '-f', 'lavfi', '-i',
                            f'sine=frequency=440:sample_rate={sample_rate}:duration=47',
                            '-c:v', 'ffv1', '-threads', '2', '-c:a', 'aac', str(source)])
                # Match the failing lecture's 682-frame, approximately 45.512-second interval.
                times = render.timeline(render.probe(source, True), 0)
                duration = times[685] - times[3]
                clip = {'rank': 1, 'sourceStart': times[3], 'sourceEnd': times[685],
                        'durationSeconds': duration, 'segments': [{'start': 0., 'end': duration,
                        'layout': 'blurred_background', 'reason': 'no_face'}]}
                spec = {'rank': 1, 'sourceStart': times[3], 'sourceEnd': times[685],
                        'frameTimes': times[3:685], 'endBoundaryFrame': times[685]}
                result = render.render({'sourcePath': str(source), 'outputPath': str(dest), 'spec': spec,
                                        'clip': clip, 'config': {'width': 90, 'height': 160, 'crf': 20, 'preset': 'fast'},
                                        'media': {'width': 160, 'height': 90, 'audioPresent': True}})
                self.assertEqual(result['metadata']['frameCount'], 682)
                self.assertTrue(result['metadata']['fullDecode'])
                self.assertLessEqual(abs(result['metadata']['audioDuration'] - duration), .025)
                audio = next(s for s in render.probe(dest)['streams'] if s['codec_type'] == 'audio')
                self.assertLessEqual(abs(float(audio['start_time'])), .002)
                self.assertEqual(int(audio['sample_rate']), 48000)

    def test_verify_rejects_observed_short_audio_tail(self):
        # Retain the exact guard that rejected the real lecture's 34.54 ms short tail.
        duration = 45.512
        times = [round(i * duration / 682, 6) for i in range(682)]
        spec = {'sourceStart': 0., 'sourceEnd': duration, 'frameTimes': times}
        video = {'codec_name': 'h264', 'width': 90, 'height': 160,
                 'pix_fmt': 'yuv420p', 'sample_aspect_ratio': '1:1', 'duration': str(duration)}
        frames = {'streams': [video], 'frames': [{'best_effort_timestamp_time': str(t)} for t in times]}
        audio = {'codec_type': 'audio', 'codec_name': 'aac', 'start_time': '0.000000',
                 'duration': '45.477460', 'sample_rate': '22050'}
        with patch.object(render, 'probe', side_effect=[frames, {'streams': [audio]}]), patch.object(render, 'run') as decode:
            with self.assertRaisesRegex(ValueError, 'Audio start/end is out of sync'):
                render.verify('/fixture/rejected.mp4', spec, {'width': 90, 'height': 160}, True)
            decode.assert_not_called()

    def test_frame_boundary_search_in_safe_intervals(self):
        ts = [i / 25 for i in range(1000)]
        self.assertEqual(ts[render.nearest(ts, 28.414, {'min': 28., 'max': 28.414})], 28.4)
        self.assertEqual(ts[render.nearest(ts, 28.414, {'min': 28.414, 'max': 29.})], 28.44)
        with self.assertRaisesRegex(ValueError, 'review required'):
            render.nearest(ts, 28.414, {'min': 28.414, 'max': 28.414})
        # A frame on the singleton shot boundary is allowed.
        self.assertEqual(ts[render.nearest(ts, 28.4, {'min': 28.4, 'max': 28.4})], 28.4)

    def test_vfr_and_nonzero_origin(self):
        ts = render.timeline({'frames': [{'best_effort_timestamp_time': str(t)} for t in [2, 2.04, 2.12, 2.16]]}, 2)
        self.assertAlmostEqual(ts[2], .12)
        self.assertEqual(render.nearest(ts, .1, {'min': .09, 'max': .14}), 2)
        for frames in [[0, 0], [1, 0]]:
            with self.assertRaises(ValueError):
                render.timeline({'frames': [{'best_effort_timestamp_time': str(t)} for t in frames]}, 0)

    def test_outward_crop_quantization_and_fallback_padding(self):
        c = fixture_clip()
        self.assertEqual(render.frame_layout(c, .09, 1280, 720)['reason'], 'frame_quantization_padding')
        self.assertEqual(render.frame_layout(c, 5.1, 1280, 720)['layout'], 'blurred_background')
        self.assertEqual(render.frame_layout(c, 10.1, 1280, 720)['x'], 768)
        d = render.frame_layout(c, .2, 1280, 720)
        self.assertLessEqual(d['x'], .05 * 1280)
        self.assertGreaterEqual(d['x'] + d['width'], (.05 + .31640625) * 1280)
        c['segments'][0]['layout'] = 'unavailable'
        with self.assertRaises(ValueError):
            render.frame_layout(c, .2, 1280, 720)

    def test_native_variable_frame_rate_without_audio(self):
        with tempfile.TemporaryDirectory(prefix='clipverti-render-vfr-') as folder:
            source, dest = Path(folder) / 'source.mp4', Path(folder) / 'out.mp4'
            render.run(['ffmpeg', '-v', 'error', '-nostdin', '-n', '-f', 'lavfi', '-i',
                        'testsrc2=s=160x90:r=10:d=22', '-vf', "select='not(eq(mod(n,3),1))'",
                        '-fps_mode', 'vfr', '-c:v', 'libx264', '-threads', '2', str(source)])
            clip = fixture_clip()
            clip.update(sourceStart=0., sourceEnd=20.1, durationSeconds=20.1)
            clip['segments'] = [{'start': 0., 'end': 20.1, 'layout': 'blurred_background', 'reason': 'no_face'}]
            plan = {'media': {'width': 160, 'height': 90, 'audioPresent': False, 'sourceOriginSeconds': 0}, 'clips': [clip]}
            cut = {'proposal': {'rank': 1}, 'start': 0., 'end': 20.1,
                   'startBoundary': {'allowedInterval': {'min': 0., 'max': 0.}},
                   'endBoundary': {'allowedInterval': {'min': 20.1, 'max': 20.1}}}
            prepared = render.prepare({'sourcePath': str(source), 'plan': plan, 'cuts': [cut]})
            spec = prepared['clips'][0]
            result = render.render({'sourcePath': str(source), 'outputPath': str(dest), 'spec': spec,
                                    'clip': clip, 'config': {'width': 180, 'height': 320, 'crf': 20, 'preset': 'fast'},
                                    'media': plan['media']})
            self.assertIsNone(result['metadata']['audioCodec'])
            self.assertEqual(result['metadata']['frameCount'], len(spec['frameTimes']))

    def test_native_reencode_dynamic_crop_blur_audio_and_timestamps(self):
        with tempfile.TemporaryDirectory(prefix='clipverti-render-test-') as folder:
            source, dest = Path(folder) / 'source.mp4', Path(folder) / 'out.mp4'
            render.run(['ffmpeg', '-v', 'error', '-nostdin', '-n', '-f', 'lavfi', '-i',
                        "color=c=red:s=320x180:r=10:d=22,drawbox=x=160:y=0:w=160:h=180:color=blue:t=fill,negate=enable='mod(n,2)'",
                        '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=22',
                        '-c:v', 'libx264', '-threads', '2', '-c:a', 'aac', str(source)])
            clip = fixture_clip()
            plan = {'media': {'width': 320, 'height': 180, 'audioPresent': True, 'sourceOriginSeconds': 0}, 'clips': [clip]}
            cut = {'proposal': {'rank': 1}, 'start': .1, 'end': 20.1,
                   'startBoundary': {'allowedInterval': {'min': .1, 'max': .1}},
                   'endBoundary': {'allowedInterval': {'min': 20.1, 'max': 20.1}}}
            prepared = render.prepare({'sourcePath': str(source), 'plan': plan, 'cuts': [cut]})
            spec = prepared['clips'][0]
            self.assertEqual(len(spec['frameTimes']), 200)
            config = {'width': 180, 'height': 320, 'crf': 20, 'preset': 'fast'}
            result = render.render({'sourcePath': str(source), 'outputPath': str(dest), 'spec': spec,
                                    'clip': clip, 'config': config, 'media': plan['media']})
            self.assertEqual(result['metadata']['frameCount'], 200)
            self.assertEqual(result['layoutFrames'], {'crop': 150, 'blurred_background': 50})
            # Inspect decoded RGB: commands must actually switch crop from left to right.
            import subprocess
            def pixel(at, x=89, y=159):
                b = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(at), '-i', str(dest), '-vf',
                                    f'crop=2:2:{x}:{y},format=rgb24', '-frames:v', '1', '-f', 'rawvideo', '-'],
                                   check=True, capture_output=True).stdout
                return tuple(b[:3])
            red, blue = pixel(1.1), pixel(11.1)
            # The .1-second source start is odd frame 1 (cyan), followed by red.
            first, following = pixel(0), pixel(.1)
            self.assertLess(first[0], 40); self.assertGreater(first[1], 200)
            self.assertGreater(following[0], 200); self.assertLess(following[1], 40)
            self.assertGreater(red[0], 200); self.assertLess(red[2], 40)
            self.assertGreater(blue[2], 200); self.assertLess(blue[0], 40)
            # Fallback preserves both halves of the wide source in its foreground.
            left, right = pixel(6, 45), pixel(6, 135)
            self.assertLess(left[0], 40); self.assertGreater(left[2], 200)
            self.assertGreater(right[0], 200); self.assertLess(right[2], 40)
            b = render.probe(dest)
            self.assertEqual(len([s for s in b['streams'] if s['codec_type'] == 'audio']), 1)
            with self.assertRaisesRegex(ValueError, 'replace'):
                render.render({'outputPath': str(dest), 'spec': spec, 'clip': clip, 'config': config})


if __name__ == '__main__':
    unittest.main()
