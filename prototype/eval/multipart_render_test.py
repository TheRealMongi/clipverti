from pathlib import Path
import tempfile
import unittest
import json
from unittest.mock import patch

import multipart_render as worker
import render


class MultipartTests(unittest.TestCase):
    def test_part_shorter_than_twenty_is_only_allowed_inside_valid_join(self):
        times = [i / 25 for i in range(1000)]
        words = [{'start': .2, 'end': 12.9}, {'start': 18., 'end': 25.9}]
        parts = [{'start': .2, 'end': 13., 'firstWordIndex': 0, 'lastWordIndex': 0,
                  'startInterval': {'min': .2, 'max': .2}, 'endInterval': {'min': 13., 'max': 13.}},
                 {'start': 18., 'end': 26., 'firstWordIndex': 1, 'lastWordIndex': 1,
                  'startInterval': {'min': 18., 'max': 18.}, 'endInterval': {'min': 26., 'max': 26.}}]
        specs = worker.prepare_parts(times, parts, words, [])
        self.assertAlmostEqual(worker.joined_spec(specs)['sourceEnd'], 20.8)
        with self.assertRaisesRegex(ValueError, '20–90'):
            worker.prepare_parts(times, parts[1:], words, [])
        with self.assertRaisesRegex(ValueError, 'word'):
            worker.safe(1., words, [])
        with self.assertRaisesRegex(ValueError, 'shot'):
            worker.safe(.2, [], [.25])
        with self.assertRaises(ValueError):
            worker.prepare_parts(times, list(reversed(parts)), words, [])

    def test_completed_join_is_reverified_on_retry_and_corruption_is_not_overwritten(self):
        with tempfile.TemporaryDirectory(prefix='clipverti-join-reuse-') as folder:
            folder = Path(folder); source = folder / 'source.mp4'; source.write_bytes(b'fixture-source')
            def ref(name, value):
                path = folder / name; path.write_text(json.dumps(value)); return {'path': str(path), 'sha256': worker.digest(path)}
            transcript = ref('transcript.json', {'inputId': 'LOCAL-05', 'sourceSha256': worker.digest(source),
                'segments': [{'words': [{'start': .2, 'end': 12.9}, {'start': 18., 'end': 25.9}]}]})
            analysis = ref('analysis.json', {'inputId': 'LOCAL-05', 'sourceSha256': worker.digest(source),
                'transcriptSha256': transcript['sha256'], 'shots': [{'start': 0., 'end': 30.}],
                'media': {'width': 160, 'height': 90, 'audioPresent': False, 'sourceOriginSeconds': 0}})
            reframing = ref('reframe.json', {'inputId': 'LOCAL-05', 'clips': [
                {'sourceStart': 0., 'sourceEnd': 30., 'qualityStatus': 'ready'} for _ in range(2)]})
            parts = [{'start': .2, 'end': 13., 'firstWordIndex': 0, 'lastWordIndex': 0,
                      'startInterval': {'min': .2, 'max': .2}, 'endInterval': {'min': 13., 'max': 13.}},
                     {'start': 18., 'end': 26., 'firstWordIndex': 1, 'lastWordIndex': 1,
                      'startInterval': {'min': 18., 'max': 18.}, 'endInterval': {'min': 26., 'max': 26.}}]
            approval = {'answer': 'yes', 'scope': 'prepare_for_owner_review'}
            approved = ref('approved.json', {'approval': approval, 'transcript': transcript,
                'analysis': analysis, 'editorialReview': {}, 'parts': [{k: p[k] for k in ['start', 'end', 'firstWordIndex', 'lastWordIndex']} for p in parts]})
            request = ref('request.json', {'inputId': 'LOCAL-05', 'originalRank': 1, 'approval': approval,
                'approvedPlan': approved, 'editorialReview': {}, 'transcript': transcript, 'analysis': analysis,
                'reframing': reframing, 'parts': parts, 'sourcePath': str(source), 'sourceSha256': worker.digest(source),
                'outputDir': str(folder / 'out'), 'config': {'width': 90, 'height': 160, 'crf': 20, 'preset': 'fast'}})
            probe = {'streams': [{'width': 160, 'height': 90}],
                     'frames': [{'best_effort_timestamp_time': str(i / 25)} for i in range(751)]}
            def part_render(data):
                Path(data['outputPath']).write_bytes(b'encoded-part'); return {'metadata': {'fullDecode': True}}
            def join(paths, specs, dest, config, audio):
                dest.write_bytes(b'verified-join'); return {'fullDecode': True}, worker.joined_spec(specs)
            with patch.object(render, 'probe', return_value=probe), patch.object(render, 'run', return_value='fixture-ffmpeg'), \
                 patch.object(render, 'render', side_effect=part_render) as encoder, patch.object(worker, 'join_parts', side_effect=join) as merger, \
                 patch.object(render, 'verify', return_value={'fullDecode': True}) as verifier:
                first = worker.execute(request['path']); second = worker.execute(request['path'])
                self.assertFalse(first['reused']); self.assertTrue(second['reused']); self.assertEqual(first['path'], second['path'])
                self.assertEqual(encoder.call_count, 2); self.assertEqual(merger.call_count, 1); self.assertEqual(verifier.call_count, 1)
                Path(first['path']).write_bytes(b'corrupt-output')
                with self.assertRaisesRegex(ValueError, 'identity/hash'):
                    worker.execute(request['path'])
                self.assertEqual(merger.call_count, 1)

    def test_native_join_preserves_cfr_and_vfr_frames_audio_and_content(self):
        for vfr in [False, True]:
            with self.subTest(vfr=vfr), tempfile.TemporaryDirectory(prefix='clipverti-join-test-') as folder:
                source = Path(folder) / 'source.mp4'
                filters = "drawbox=x=0:y=0:w=iw:h=ih:color=blue:t=fill:enable='gte(t,18)'"
                if vfr:
                    filters += ",select='not(eq(mod(n,3),1))'"
                render.run(['ffmpeg', '-v', 'error', '-nostdin', '-n', '-f', 'lavfi', '-i',
                            'color=c=red:s=160x90:r=25:d=28', '-f', 'lavfi', '-i',
                            'sine=frequency=440:sample_rate=48000:duration=28', '-vf', filters,
                            '-fps_mode', 'vfr', '-c:v', 'libx264', '-threads', '2', '-c:a', 'aac', str(source)])
                times = render.timeline(render.probe(source, True), 0)
                words = [{'start': .2, 'end': 12.9}, {'start': 18., 'end': 25.9}]
                parts = [{'start': .2, 'end': 13.08, 'firstWordIndex': 0, 'lastWordIndex': 0,
                          'startInterval': {'min': .2, 'max': .2}, 'endInterval': {'min': 13.08, 'max': 13.08}},
                         {'start': 18., 'end': 26.04, 'firstWordIndex': 1, 'lastWordIndex': 1,
                          'startInterval': {'min': 18., 'max': 18.}, 'endInterval': {'min': 26.04, 'max': 26.04}}]
                specs = worker.prepare_parts(times, parts, words, [])
                paths, config = [], {'width': 90, 'height': 160, 'crf': 20, 'preset': 'fast'}
                for i, spec in enumerate(specs):
                    path = Path(folder) / f'part-{i}.mp4'
                    context_start = 0. if i == 0 else 8.
                    clip = {'sourceStart': context_start, 'sourceEnd': 28., 'durationSeconds': 28. - context_start,
                            'segments': [{'start': 0., 'end': 28. - context_start, 'layout': 'blurred_background', 'reason': 'no_face'}]}
                    render.render({'sourcePath': str(source), 'outputPath': str(path), 'spec': spec, 'clip': clip,
                                   'config': config, 'media': {'width': 160, 'height': 90, 'audioPresent': True}})
                    paths.append(path)
                dest = Path(folder) / 'joined.mp4'
                meta, expected = worker.join_parts(paths, specs, dest, config)
                self.assertEqual(meta['frameCount'], sum(len(s['frameTimes']) for s in specs))
                self.assertTrue(meta['fullDecode'])
                self.assertLessEqual(abs(meta['audioDuration'] - expected['sourceEnd']), .025)
                import subprocess
                def pixel(at):
                    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-threads', '2', '-ss', str(at), '-i', str(dest),
                                                   '-vf', 'crop=2:2:44:78,format=rgb24', '-frames:v', '1', '-f', 'rawvideo', '-'])
                    return tuple(raw[:3])
                self.assertGreater(pixel(1)[0], 200)
                self.assertGreater(pixel(meta['videoDuration'] - 1)[2], 200)


if __name__ == '__main__':
    unittest.main()
