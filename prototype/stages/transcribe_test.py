import copy
import contextlib
import io
import array
import subprocess
import tempfile
import wave
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('worker', Path(__file__).with_name('transcribe.py'))
worker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(worker)


class NormalizationTests(unittest.TestCase):
    def test_preserves_missing_alignment_and_speaker_without_inventing_them(self):
        result = worker.normalize_segments([{'start': 0, 'end': 2, 'text': 'Pay $50 today.', 'words': [
            {'word': 'Pay', 'start': .1, 'end': .5, 'speaker': 'SPEAKER_00'},
            {'word': '$50'}, {'word': 'today.', 'start': 1, 'end': 1.5},
        ]}], 1800, {'SPEAKER_00'})
        self.assertEqual(result[0]['words'][1], {'text': '$50', 'start': None, 'end': None, 'speaker': None, 'alignment': 'unaligned'})
        self.assertIsNone(result[0]['words'][2]['speaker'])

    def test_out_of_bounds_or_reordered_words_fail(self):
        for words in ([{'word': 'bad', 'start': 1, 'end': 5}], [
            {'word': 'first', 'start': 1, 'end': 1.5}, {'word': 'second', 'start': .1, 'end': .5},
        ]):
            with self.assertRaises(worker.StageError):
                worker.normalize_segments([{'start': 0, 'end': 2, 'text': 'bad', 'words': words}], 1800, set())

    def test_unknown_speaker_and_nonfinite_segment_fail(self):
        with self.assertRaises(worker.StageError):
            worker.normalize_segments([{'start': 0, 'end': 2, 'text': 'Hi', 'words': [{'word': 'Hi', 'start': .1, 'end': .5, 'speaker': 'SPEAKER_99'}]}], 1800, {'SPEAKER_00'})
        with self.assertRaises(worker.StageError):
            worker.normalize_segments([{'start': float('nan'), 'end': 2, 'text': 'Hi'}], 1800, set())

    def test_failed_segment_alignment_preserves_all_text(self):
        result = worker.normalize_segments([{'start': 1, 'end': 2, 'text': 'Two words', 'words': []}], 1800, set())
        self.assertEqual([word['text'] for word in result[0]['words']], ['Two', 'words'])
        self.assertTrue(all(word['start'] is None for word in result[0]['words']))


class RequestTests(unittest.TestCase):
    def request(self):
        return {
            'schemaVersion': 1, 'stage': 'transcription', 'jobId': 'job', 'inputId': 'input',
            'inputPath': '/tmp/video.mp4', 'inputSha256': 'a' * 64, 'sourceSha256': 'b' * 64,
            'durationSeconds': 1800, 'config': {
                'model': 'medium.en', 'alignmentModel': 'WAV2VEC2_ASR_BASE_960H',
                'diarizationModel': 'pyannote/speaker-diarization-community-1', 'device': 'cpu',
                'computeType': 'int8', 'batchSize': 4, 'threads': 4, 'engineVersion': '3.8.6',
            },
        }

    def test_accepts_only_the_recorded_request_contract(self):
        request = self.request()
        self.assertEqual(worker.validate_request(request), request)
        request['unexpected'] = 'field'
        with self.assertRaises(worker.StageError):
            worker.validate_request(request)

    def test_rejects_nonfinite_or_ineligible_duration_and_boolean_schema_version(self):
        for value in (float('nan'), float('inf'), True, 1799, 5401):
            request = self.request()
            request['durationSeconds'] = value
            with self.assertRaises(worker.StageError):
                worker.validate_request(request)
        request = self.request()
        request['schemaVersion'] = True
        with self.assertRaises(worker.StageError):
            worker.validate_request(request)

    def test_rejects_invalid_cpu_options_and_boolean_thread_count(self):
        for key, value in (('threads', True), ('threads', 0), ('batchSize', 65), ('computeType', 'float16')):
            request = self.request()
            request['config'][key] = value
            with self.assertRaises(worker.StageError):
                worker.validate_request(request)


class ProgressTests(unittest.TestCase):
    def test_reports_bounded_monotonic_work_counters(self):
        output = io.StringIO()
        report = worker.progress_callback('diarize')
        with contextlib.redirect_stderr(output):
            for value in (float('nan'), -1, True, 0, 1, 5, 4, 5, 99, 101, 100):
                report(value)
        self.assertEqual(output.getvalue().splitlines(), [
            'CLIPVERTI_PROGRESS:diarize:0', 'CLIPVERTI_PROGRESS:diarize:5',
            'CLIPVERTI_PROGRESS:diarize:95', 'CLIPVERTI_PROGRESS:diarize:100',
        ])


class AudioTimelineTests(unittest.TestCase):
    def test_delayed_audio_keeps_leading_silence_on_the_video_timeline(self):
        with tempfile.TemporaryDirectory(prefix='clipverti-timeline-test-') as folder:
            source = Path(folder) / 'delayed.mkv'
            destination = Path(folder) / 'audio.wav'
            subprocess.run([
                'ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=64x64:r=10:d=4',
                '-itsoffset', '2', '-f', 'lavfi', '-i', 'sine=frequency=1000:sample_rate=16000:duration=2',
                '-map', '0:v', '-map', '1:a', '-c:v', 'ffv1', '-c:a', 'pcm_s16le', str(source),
            ], check=True, capture_output=True, timeout=30)
            worker.extract_audio(str(source), destination)
            with wave.open(str(destination)) as stream:
                self.assertEqual(stream.getframerate(), 16000)
                self.assertEqual(stream.getnchannels(), 1)
                samples = array.array('h', stream.readframes(stream.getnframes()))
            self.assertAlmostEqual(len(samples) / 16000, 4, places=2)
            self.assertEqual(max(map(abs, samples[:int(1.9 * 16000)])), 0)
            self.assertGreater(max(map(abs, samples[2 * 16000:])), 100)


    def test_small_timestamp_gap_and_continuous_audio_keep_source_timing(self):
        for gap in (0, .03):
            with self.subTest(gap=gap), tempfile.TemporaryDirectory(prefix='clipverti-small-gap-') as folder:
                source = Path(folder) / 'source.nut'
                destination = Path(folder) / 'audio.wav'
                # Ten-millisecond PCM packets make the 30ms source-time gap exact.
                timing = f'asetnsamples=n=160:p=0,asetpts=PTS+gte(N\\,8000)*{gap}/TB'
                subprocess.run([
                    'ffmpeg', '-v', 'error', '-nostdin', '-f', 'lavfi', '-i',
                    'sine=frequency=1000:sample_rate=16000:duration=1', '-af', timing,
                    '-c:a', 'pcm_s16le', '-f', 'nut', str(source),
                ], check=True, capture_output=True, timeout=30)
                worker.extract_audio(str(source), destination)
                with wave.open(str(destination)) as stream:
                    self.assertEqual(stream.getframerate(), 16000)
                    samples = array.array('h', stream.readframes(stream.getnframes()))
                self.assertLessEqual(abs(len(samples) - round((1 + gap) * 16000)), 1)
                self.assertGreater(max(map(abs, samples[1600:3200])), 100)
                self.assertGreater(max(map(abs, samples[-3200:-1600])), 100)
                if gap:
                    self.assertLessEqual(max(map(abs, samples[8032:8448])), 1)


if __name__ == '__main__':
    unittest.main()
