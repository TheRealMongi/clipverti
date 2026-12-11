from pathlib import Path
import array
import json
import math
import tempfile
import unittest
import wave

import audio_tail_render as worker
import render


class AudioTailTests(unittest.TestCase):
    def test_sample_bounds_and_specific_padding_limit(self):
        p = worker.samples(1604.44, 1682.72, 1604.4401, 1682.695, 44100)
        self.assertLessEqual(p['actualSourceAudioEnd'], 1682.695)
        self.assertLess(1682.695 - p['actualSourceAudioEnd'], 1 / 44100)
        self.assertLessEqual(p['leadSamples48000'], 5)
        for args in [(0, 20.08, .0001, 20.015, 48000), (0, 19, .0001, 18.99, 48000),
                     (0, 20.04, -.001, 20.015, 48000), (0, 20.04, .01, 20.015, 48000),
                     (0, 20.04, .0001, 20.04, 48000)]:
            with self.assertRaises(ValueError): worker.samples(*args)

    def make_audio(self, path, following_frequency):
        rate = 48000; values = array.array('h')
        for i in range(22 * rate):
            freq = 440 if i < 1008720 else following_frequency
            values.append(round(12000 * math.sin(2 * math.pi * freq * i / rate)))
        with wave.open(str(path), 'wb') as wav:
            wav.setnchannels(1); wav.setsampwidth(2); wav.setframerate(rate); wav.writeframes(values.tobytes())

    def test_later_utterance_cannot_affect_lossless_speech_or_silence(self):
        with tempfile.TemporaryDirectory() as folder:
            folder = Path(folder); a = folder / 'a.wav'; b = folder / 'b.wav'
            self.make_audio(a, 3000); self.make_audio(b, 7000)
            p = worker.samples(1, 21.04, 1.0001, 21.015, 48000)
            one = folder / 'one.wav'; two = folder / 'two.wav'
            proof = worker.pad_audio(a, one, p); worker.pad_audio(b, two, p)
            # Identical retained samples, radically different next utterances.
            self.assertEqual(one.read_bytes(), two.read_bytes())
            self.assertGreater(proof['verifiedTailSilentSamples'], 1150)
            with wave.open(str(one), 'rb') as wav:
                pcm = array.array('h', wav.readframes(wav.getnframes()))
            self.assertTrue(any(pcm[:10000])); self.assertFalse(any(pcm[-2000:]))

    def test_native_frame_schedule_and_aac_tail_remain_valid(self):
        with tempfile.TemporaryDirectory() as folder:
            folder = Path(folder); source = folder / 'source.mp4'; audio = folder / 'audio.wav'; pcm = folder / 'pcm.wav'
            self.make_audio(audio, 3000)
            render.run(['ffmpeg', '-v', 'error', '-nostdin', '-n', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=25:duration=22',
                        '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-threads', '2', str(source)])
            spec = {'rank': 6, 'sourceStart': 1., 'sourceEnd': 21.04, 'frameTimes': [round(1 + i / 25, 6) for i in range(501)], 'endBoundaryFrame': 21.04}
            context = {'sourceStart': 1.0001, 'durationSeconds': 20.0149, 'segments': [
                {'start': 0., 'end': 20.0149, 'layout': 'blurred_background', 'reason': 'fixture'}]}
            config = {'width': 90, 'height': 160, 'crf': 20, 'preset': 'fast'}; video = folder / 'video.mp4'
            render.render({'sourcePath': str(source), 'outputPath': str(video), 'spec': spec, 'clip': context,
                           'config': config, 'media': {'width': 160, 'height': 90, 'audioPresent': False}})
            worker.pad_audio(audio, pcm, worker.samples(1, 21.04, 1.0001, 21.015, 48000))
            out = folder / 'final.mp4'
            render.run(['ffmpeg', '-v', 'error', '-nostdin', '-n', '-threads', '2', '-i', str(video), '-i', str(pcm),
                        '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-ar', '48000', '-b:a', '128k',
                        '-t', '20.04', str(out)])
            meta = worker.verify_encoded_tail(out, spec, config)
            self.assertTrue(meta['fullDecode']); self.assertEqual(meta['frameCount'], 501)
            self.assertLessEqual(abs(meta['audioDuration'] - meta['videoDuration']), .025)

    def test_approval_and_changed_input_are_rejected_before_native_work(self):
        with tempfile.TemporaryDirectory() as folder:
            p = Path(folder) / 'request.json'; p.write_text(json.dumps({'approval': {}}))
            with self.assertRaisesRegex(ValueError, 'Missing approved'): worker.execute(p)
            approved = Path(folder) / 'approved.json'; approved.write_text('{}')
            q = {'approval': {'answer': 'approved', 'scope': 'sample_accurate_audio_end_with_25ms_silent_video_tail'},
                 'approvedPlan': {'path': str(approved), 'sha256': '0' * 64}}
            p.write_text(json.dumps(q))
            with self.assertRaisesRegex(ValueError, 'checksum'): worker.execute(p)
            q['approvedPlan']['sha256'] = render.sha(approved); q['inputId'] = 'wrong'; p.write_text(json.dumps(q))
            approved.write_text(json.dumps({'inputId': 'LOCAL-10'})); q['approvedPlan']['sha256'] = render.sha(approved);p.write_text(json.dumps(q))
            with self.assertRaisesRegex(ValueError, 'differs from approved'): worker.execute(p)


if __name__ == '__main__':
    unittest.main()
