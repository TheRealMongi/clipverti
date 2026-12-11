"""Offline checks for the proposed readiness trial; no provider or model calls."""
import importlib.util
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import MagicMock, patch


def load_trial():
    sdk = MagicMock()
    sdk.is_local.return_value = True
    sdk.App.return_value.cls.side_effect = lambda **kwargs: lambda cls: cls
    sdk.enter.side_effect = lambda: lambda fn: fn
    sdk.method.side_effect = lambda: lambda fn: fn
    spec = importlib.util.spec_from_file_location('startup_trial', Path(__file__).with_name('modal-startup-benchmark.py'))
    module = importlib.util.module_from_spec(spec)
    with patch.dict(sys.modules, {'modal':sdk}):
        spec.loader.exec_module(module)
    return module


def response(ordinal=1, identity='94c4ab0f-3d52-4e18-ad23-7eb1fdd5dae9'):
    return {'containerIdentity':identity, 'moduleImportSeconds':1.,
            'modelConstructionSeconds':2., 'setupSeconds':3.,
            'readyAt':100., 'handlerEnteredAt':101.+ordinal, 'callOrdinal':ordinal,
            'runtime':{'python':'3.12.3','fasterWhisper':'1.2.1','ctranslate2':'4.6.0'}}


class StartupTrialTests(unittest.TestCase):
    def test_warm_measurement_requires_same_initialized_worker(self):
        module=load_trial()
        module.validate_response(response(2), 2, response())
        with self.assertRaisesRegex(ValueError, 'reuse'):
            module.validate_response(response(2, 'b7bcd48e-d27d-4773-a963-8246a092e881'), 2, response())

    def test_nonfinite_and_inconsistent_timings_rejected(self):
        module=load_trial()
        for update in ({'setupSeconds':float('nan')}, {'setupSeconds':9.}, {'handlerEnteredAt':99.}):
            with self.subTest(update=update), self.assertRaises(ValueError):
                module.validate_response({**response(), **update}, 1)

    def test_preflight_cannot_start_cloud_app(self):
        module=load_trial()
        with patch.object(module, 'verify_model_assets', return_value=[]), patch.object(module.resource, 'setrlimit'):
            module.main(check_only=True)
        module.app.run.assert_not_called()

    def test_manifest_archive_entries_are_skipped_and_all_pinned_files_verified(self):
        module=load_trial()
        with tempfile.TemporaryDirectory() as directory:
            module.ROOT=Path(directory)
            module.MODEL=module.ROOT/'prototype/.model-cache'/module.MODEL_RELATIVE
            module.MODEL.mkdir(parents=True)
            assets=[{'url':'https://example.test/public-model.zip', 'archiveSha256':'a'*64}]
            for name in ('model.bin','config.json','tokenizer.json','vocabulary.txt'):
                path=module.MODEL/name;path.write_bytes(name.encode())
                assets.append({'cachePath':str(module.MODEL_RELATIVE/name),
                               'sha256':hashlib.sha256(name.encode()).hexdigest()})
            (module.ROOT/'prototype/model-assets.json').write_text(json.dumps({'assets':assets}))
            self.assertEqual(len(module.verify_model_assets()),4)
            (module.MODEL/'model.bin').write_bytes(b'changed')
            with self.assertRaisesRegex(ValueError,'changed'): module.verify_model_assets()

    def test_watchdog_targets_only_the_trial_app(self):
        module=load_trial()
        with tempfile.TemporaryDirectory() as directory:
            expired=module.threading.Event();path=Path(directory)/'watchdog.json'
            with patch.object(module.subprocess,'run') as run:
                module.stop_trial('ap-test',path,expired)
            run.assert_called_once_with([sys.executable,'-m','modal','app','stop','ap-test'],
                                        capture_output=True,text=True,timeout=15,check=True)
            self.assertTrue(expired.is_set())
            self.assertTrue(json.loads(path.read_text())['stopRequestAccepted'])

    def test_two_calls_and_replay_is_blocked_before_cloud_start(self):
        module=load_trial()
        with tempfile.TemporaryDirectory() as directory:
            module.ROOT=Path(directory)
            calls=[MagicMock(object_id='fc-first'), MagicMock(object_id='fc-warm')]
            for ordinal,call in enumerate(calls,1): call.get.return_value=response(ordinal)
            probe=MagicMock();probe.probe.spawn.side_effect=calls
            module.app.app_id='ap-test'
            with patch.object(module, 'ReadinessProbe', return_value=probe), patch.object(module, 'verify_model_assets', return_value=[]), patch.object(module.resource, 'setrlimit'):
                module.main()
                with self.assertRaises(FileExistsError): module.main()
            self.assertEqual(probe.probe.spawn.call_count,2)
            module.app.run.assert_called_once()
            verification=json.loads((module.ROOT/module.DESTINATION/'verification.json').read_text())
            self.assertTrue(verification['sameInitializedWorker'])

    def test_timeout_cancels_own_call_and_never_starts_warm(self):
        module=load_trial()
        with tempfile.TemporaryDirectory() as directory:
            module.ROOT=Path(directory)
            call=MagicMock();call.get.side_effect=TimeoutError('trial deadline')
            probe=MagicMock();probe.probe.spawn.return_value=call
            with patch.object(module, 'ReadinessProbe', return_value=probe), patch.object(module, 'verify_model_assets', return_value=[]), patch.object(module.resource, 'setrlimit'):
                with self.assertRaises(TimeoutError): module.main()
            probe.probe.spawn.assert_called_once()
            call.cancel.assert_called_once_with(terminate_containers=True)
            self.assertTrue(json.loads((module.ROOT/module.DESTINATION/'failure.json').read_text())['cancellationConfirmed'])


if __name__ == '__main__':
    unittest.main()
