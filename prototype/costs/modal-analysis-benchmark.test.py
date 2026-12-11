"""Offline regression checks for bounded transfers and duplicate-attempt protection."""
import copy
import hashlib
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import MagicMock, patch


def load_worker():
    sdk = MagicMock()
    sdk.is_local.return_value = True
    sdk.App.return_value.function.side_effect = lambda **kwargs: lambda fn: fn
    sdk.App.return_value.local_entrypoint.side_effect = lambda: lambda fn: fn
    spec = importlib.util.spec_from_file_location('benchmark', Path(__file__).with_name('modal-analysis-benchmark.py'))
    module = importlib.util.module_from_spec(spec)
    with patch.dict(sys.modules, {'modal': sdk}):
        spec.loader.exec_module(module)
    return module


class StreamingRecoveryTests(unittest.TestCase):
    def setUp(self):
        self.module = load_worker()

    def test_hash_never_requests_whole_source(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'source.media'
            path.write_bytes(b'x'*(9*1024*1024+3))
            original_open = Path.open
            sizes = []

            class Reader:
                def __enter__(self):
                    self.file = original_open(path, 'rb')
                    return self

                def __exit__(self, *args):
                    self.file.close()

                def read(self, size=-1):
                    sizes.append(size)
                    if size < 0 or size > 1024*1024:
                        raise AssertionError('Unbounded source read')
                    return self.file.read(size)

            expected = hashlib.sha256(path.read_bytes()).hexdigest()
            with patch.object(Path, 'open', return_value=Reader()):
                self.assertEqual(self.module.file_sha256(path), expected)
            self.assertGreater(len(sizes), 9)

    def test_upload_uses_path_and_duplicate_claim_prevents_second_call(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.module.ROOT = root
            self.module.INDEX = 'index.json'
            (root/'prototype/costs').mkdir(parents=True)
            (root/'prototype/stages').mkdir()
            (root/'prototype/stages/analyze.py').write_text('worker')
            source = root/'video.media'
            source.write_bytes(b'permitted video fixture')
            request = {'schemaVersion':1, 'stage':'analysis', 'jobId':'job', 'inputId':'LOCAL-08',
                       'inputSha256':hashlib.sha256(source.read_bytes()).hexdigest(),
                       'sourceSha256':'source', 'transcriptSha256':'transcript',
                       'durationSeconds':30, 'config':{}}
            reference = root/'reference.json'
            reference.write_text(json.dumps(request))
            (root/'index.json').write_text(json.dumps({'entries':[{'inputId':'LOCAL-08',
                'path':str(reference), 'sha256':hashlib.sha256(reference.read_bytes()).hexdigest()}]}))
            (root/'prototype/corpus-manifest.json').write_text(json.dumps({'files':[
                {'id':'LOCAL-08','path':str(source)}]}))
            (root/'prototype/costs/modal-analysis-checkpoint.json').write_text(json.dumps({
                'verifiedResults':[], 'remainingInputIds':['LOCAL-08']}))
            self.module.analyze = MagicMock()
            self.module.analyze.remote.return_value = {'result':copy.deepcopy(request)}
            original_read = Path.read_bytes

            def guarded_read(path):
                if path == source:
                    raise AssertionError('Source must never become a bytes argument')
                return original_read(path)

            with patch.object(self.module.resource, 'setrlimit'), patch.object(Path, 'read_bytes', guarded_read):
                self.module.main(recovery=True)
                with self.assertRaises(FileExistsError):
                    self.module.main(recovery=True)
            self.module.analyze.remote.assert_called_once()
            self.assertIsInstance(self.module.analyze.remote.call_args.args[0], str)
            self.module.results_volume.batch_upload.return_value.__enter__.return_value.put_file.assert_called_once_with(
                source, '/staging/'+request['inputSha256']+'.media', mode=0o600)
            self.module.results_volume.remove_file.assert_called_once()

    def test_original_mode_cannot_start_new_charge(self):
        self.module.analyze = MagicMock()
        with self.assertRaisesRegex(ValueError, 'explicit streamed recovery'):
            self.module.main()
        self.module.analyze.remote.assert_not_called()

    def test_saved_remote_result_skips_source_hash_and_worker_execution(self):
        worker = b'worker'
        identity = hashlib.sha256(worker).hexdigest()
        self.module.MODEL_SHA = identity
        request = {'inputId':'LOCAL-08','inputSha256':'a'*64,'config':{}}
        saved = {'result':{'inputSha256':request['inputSha256'],
                           'config':{'workerSha256':identity}}}
        with patch.object(Path, 'read_bytes', return_value=worker), \
             patch.object(Path, 'exists', return_value=True), \
             patch.object(Path, 'read_text', return_value=json.dumps(saved)), \
             patch.object(self.module, 'file_sha256', side_effect=AssertionError('Source should not be read')), \
             patch.object(self.module.subprocess, 'run') as process:
            result = self.module.analyze(request['inputSha256']+'.media', request, identity)
        self.assertTrue(result['reusedRemoteResult'])
        process.assert_not_called()

    def test_source_path_cannot_escape_staging(self):
        with self.assertRaisesRegex(ValueError, 'Unexpected staged source name'):
            self.module.analyze('../other-file', {'inputSha256':'a'*64}, 'worker')


if __name__ == '__main__':
    unittest.main()
