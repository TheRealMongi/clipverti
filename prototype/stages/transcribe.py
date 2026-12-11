"""WhisperX transcription worker. JSON on stdin/stdout; diagnostics on stderr."""
from __future__ import annotations

import contextlib
import gc
import hashlib
import importlib.metadata
import json
import math
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
from typing import Any, Callable

# Model libraries return heterogeneous mappings; Any is confined to their boundary.
JSONMap = dict[str, Any]
SILERO_REVISION = '1e261b036686cd0017d500ee96acd1c4ba572a9d'


class StageError(Exception):
    pass


def progress_callback(phase: str) -> Callable[[float], None]:
    if phase not in ('transcribe', 'align', 'diarize'):
        raise StageError('Choose a supported progress stage.')
    last = -1

    def report(value: float) -> None:
        nonlocal last
        if not finite_number(value) or not 0 <= value <= 100:
            return
        bucket = int(value) // 5 * 5
        if bucket > last:
            sys.stderr.write(f'CLIPVERTI_PROGRESS:{phase}:{bucket}\n')
            sys.stderr.flush()
            last = bucket

    return report


def finite_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def validate_request(value: object) -> JSONMap:
    if not isinstance(value, dict) or set(value) != {
        'schemaVersion', 'stage', 'jobId', 'inputId', 'inputPath', 'inputSha256',
        'sourceSha256', 'durationSeconds', 'config',
    }:
        raise StageError('The transcription request has missing or unexpected fields.')
    if value['schemaVersion'] != 1 or isinstance(value['schemaVersion'], bool) or value['stage'] != 'transcription':
        raise StageError('The transcription request uses an unsupported schema or stage.')
    for key in ('jobId', 'inputId'):
        if not isinstance(value[key], str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,100}', value[key]):
            raise StageError('The request contains an invalid input or job identifier.')
    for key in ('sourceSha256', 'inputSha256'):
        if not isinstance(value[key], str) or not re.fullmatch('[a-f0-9]{64}', value[key]):
            raise StageError('Record a valid video checksum before transcription.')
    if not isinstance(value['inputPath'], str) or not 1 <= len(value['inputPath']) <= 4096:
        raise StageError('Choose an existing local video path.')
    if not finite_number(value['durationSeconds']) or not 1800 <= value['durationSeconds'] <= 5400:
        raise StageError('Choose a corpus video between 30 and 90 minutes long.')
    config = value['config']
    if not isinstance(config, dict) or set(config) != {
        'model', 'alignmentModel', 'diarizationModel', 'device', 'computeType',
        'batchSize', 'threads', 'engineVersion',
    }:
        raise StageError('The processing configuration is invalid.')
    if config['model'] not in ('small.en', 'medium.en', 'large-v3'):
        raise StageError('Choose a supported transcription model.')
    if config['alignmentModel'] != 'WAV2VEC2_ASR_BASE_960H' or config['diarizationModel'] != 'pyannote/speaker-diarization-community-1':
        raise StageError('Choose the recorded alignment and speaker models.')
    if config['engineVersion'] != '3.8.6':
        raise StageError('Use the pinned WhisperX processing environment.')
    if config['device'] not in ('cpu', 'cuda') or config['computeType'] not in ('int8', 'float16'):
        raise StageError('Choose a supported processing device and compute type.')
    if config['device'] == 'cpu' and config['computeType'] != 'int8':
        raise StageError('CPU transcription requires int8 compute.')
    for key, maximum in (('batchSize', 64), ('threads', 32)):
        if type(config[key]) is not int or not 1 <= config[key] <= maximum:
            raise StageError('Batch size or processing thread count is invalid.')
    return value


def inspect_media(request: JSONMap) -> None:
    source = Path(request['inputPath'])
    if not source.is_file() or source.stat().st_size > 5_000_000_000:
        raise StageError('Choose an existing video smaller than 5 GB.')
    with source.open('rb') as stream:
        digest = hashlib.file_digest(stream, 'sha256').hexdigest()
    if digest != request['inputSha256']:
        raise StageError('The video changed. Update its inspected corpus record before retrying.')
    try:
        result = subprocess.run(
            ['ffprobe', '-v', 'error', '-show_format', '-show_streams', '-of', 'json', str(source)],
            capture_output=True, text=True, check=True, timeout=120,
        )
        metadata = json.loads(result.stdout)
        duration = float(metadata['format']['duration'])
        streams = metadata['streams']
        if not finite_number(duration) or abs(duration - request['durationSeconds']) > .1:
            raise StageError('The measured video duration differs from its corpus record.')
        if not any(item.get('codec_type') == 'video' for item in streams) or not any(item.get('codec_type') == 'audio' for item in streams):
            raise StageError('Choose a video with an audio track.')
    except (subprocess.SubprocessError, FileNotFoundError, KeyError, TypeError, ValueError) as error:
        raise StageError('Could not inspect the video. Check FFprobe and choose a readable source file.') from error


def extract_audio(input_path: str, destination: Path) -> None:
    try:
        subprocess.run([
            'ffmpeg', '-v', 'error', '-xerror', '-i', input_path, '-map', '0:a:0',
            '-vn', '-ac', '1', '-ar', '16000',
            # Keep delayed audio and timestamp gaps on the source playback timeline.
            '-af', 'aresample=async=1:first_pts=0:min_hard_comp=0.001', '-c:a', 'pcm_s16le', '-n', str(destination),
        ], capture_output=True, check=True, timeout=1800)
    except (subprocess.SubprocessError, FileNotFoundError) as error:
        raise StageError('Could not read the audio. Check FFmpeg and use a verified working copy.') from error


def normalize_segments(segments: object, duration: float, known_speakers: set[str]) -> list[JSONMap]:
    if not isinstance(segments, list) or not segments:
        raise StageError('No speech was transcribed. Check the recording and try another model.')
    normalized = []
    previous = -1.0
    for segment in segments:
        if not isinstance(segment, dict):
            raise StageError('The speech model returned an invalid segment.')
        start, end, text = segment.get('start'), segment.get('end'), segment.get('text')
        if not finite_number(start) or not finite_number(end) or not 0 <= start < end <= duration + .1 or start < previous:
            raise StageError('The speech model returned invalid or out-of-order segment timings.')
        if not isinstance(text, str) or not text.strip():
            raise StageError('The speech model returned an empty speech segment.')
        previous = start
        raw_words = segment.get('words')
        if not isinstance(raw_words, list) or not raw_words:
            # Preserve unaligned text explicitly; do not synthesize timestamps.
            raw_words = [{'word': token} for token in text.split()]
        words = []
        previous_word = -1.0
        for item in raw_words:
            if not isinstance(item, dict) or not isinstance(item.get('word'), str) or not item['word'].strip():
                raise StageError('The alignment model returned an invalid word.')
            word_start, word_end = item.get('start'), item.get('end')
            aligned = finite_number(word_start) and finite_number(word_end) and word_end > word_start
            if aligned:
                if not max(0, start - .1) <= word_start < word_end <= min(duration + .1, end + .1) or word_start < previous_word:
                    raise StageError('The alignment model returned invalid word boundaries.')
                previous_word = word_start
            label = item.get('speaker')
            if label is not None and label not in known_speakers:
                raise StageError('A word references a speaker that was not detected.')
            words.append({
                'text': item['word'].strip(), 'start': float(word_start) if aligned else None,
                'end': float(word_end) if aligned else None,
                'speaker': label, 'alignment': 'aligned' if aligned else 'unaligned',
            })
        normalized.append({'start': float(start), 'end': float(end), 'text': text.strip(), 'words': words})
    return normalized


def load_local_vad(torch: Any) -> Any:
    from whisperx.vads.silero import Silero
    from whisperx.vads.vad import Vad

    repository = Path(os.environ['TORCH_HOME']) / 'hub' / f'silero-vad-{SILERO_REVISION}'
    if not (repository / 'hubconf.py').is_file():
        raise StageError('Cache the recorded Silero VAD snapshot before transcription.')

    class LocalSilero(Silero):
        def __init__(self) -> None:
            Vad.__init__(self, .5)
            self.vad_onset = .5
            self.chunk_size = 30
            self.vad_pipeline, utilities = torch.hub.load(
                str(repository), 'silero_vad', source='local', onnx=False,
            )
            self.get_speech_timestamps, _, self.read_audio, _, _ = utilities

    return LocalSilero()


def process(request: JSONMap) -> JSONMap:
    os.environ['PYANNOTE_METRICS_ENABLED'] = '0'
    token = os.environ.get('HF_TOKEN', '').strip()
    if not token:
        raise StageError('Set HF_TOKEN in .env.prototype and confirm speaker-model access before running.')
    inspect_media(request)
    try:
        if importlib.metadata.version('whisperx') != request['config']['engineVersion']:
            raise StageError('Install the pinned WhisperX version before running transcription.')
        import torch
        import whisperx
        from whisperx.diarize import DiarizationPipeline
        from pyannote.audio.core.task import Problem, Resolution, Specifications
    except (ImportError, importlib.metadata.PackageNotFoundError) as error:
        raise StageError('Install the Python processing dependencies before running transcription.') from error
    config = request['config']
    device = config['device']
    if device == 'cuda' and not torch.cuda.is_available():
        raise StageError('CUDA is unavailable. Choose CPU processing or a GPU machine.')
    torch.set_num_threads(config['threads'])
    def release() -> None:
        gc.collect()
        if device == 'cuda':
            torch.cuda.empty_cache()

    started = time.monotonic()
    with tempfile.TemporaryDirectory(prefix='clipverti-audio-') as temporary:
        audio_file = Path(temporary) / 'audio.wav'
        sys.stderr.write('CLIPVERTI_STAGE:extract\n')
        extract_start = time.monotonic()
        extract_audio(request['inputPath'], audio_file)
        audio = whisperx.load_audio(str(audio_file))
        extract_seconds = time.monotonic() - extract_start
        sys.stderr.write('CLIPVERTI_STAGE:transcribe\n')
        transcribe_start = time.monotonic()
        model = whisperx.load_model(config['model'], device, compute_type=config['computeType'], language='en', vad_model=load_local_vad(torch), local_files_only=True, threads=config['threads'])
        raw = model.transcribe(audio, batch_size=config['batchSize'], language='en', progress_callback=progress_callback('transcribe'))
        transcribe_seconds = time.monotonic() - transcribe_start
        del model
        release()
        if raw.get('language') != 'en':
            raise StageError('The speech model did not return an English transcript.')
        sys.stderr.write('CLIPVERTI_STAGE:align\n')
        align_start = time.monotonic()
        alignment, metadata = whisperx.load_align_model(language_code='en', device=device, model_name=config['alignmentModel'])
        aligned = whisperx.align(raw['segments'], alignment, metadata, audio, device, return_char_alignments=False, interpolate_method='ignore', progress_callback=progress_callback('align'))
        align_seconds = time.monotonic() - align_start
        del alignment
        release()
        sys.stderr.write('CLIPVERTI_STAGE:diarize\n')
        diarize_start = time.monotonic()
        # These three metadata types occur in the verified community-1 checkpoints.
        with torch.serialization.safe_globals([Specifications, Problem, Resolution]):
            diarizer = DiarizationPipeline(model_name=config['diarizationModel'], token=token, device=device)
        diarization = diarizer(audio, progress_callback=progress_callback('diarize'))
        combined = whisperx.assign_word_speakers(diarization, aligned, fill_nearest=False)
        diarize_seconds = time.monotonic() - diarize_start
        turns = []
        for _, row in diarization.iterrows():
            a, b, label = float(row['start']), float(row['end']), str(row['speaker'])
            if not finite_number(a) or not finite_number(b) or not 0 <= a < b <= request['durationSeconds'] + .1 or not re.fullmatch(r'SPEAKER_\d+', label):
                raise StageError('The speaker model returned invalid labels or time bounds.')
            turns.append({'start': a, 'end': b, 'speaker': label})
        if not turns:
            raise StageError('No speakers were detected. Check model access and the recording.')
        segments = normalize_segments(combined['segments'], request['durationSeconds'], {turn['speaker'] for turn in turns})
    words = [word for segment in segments for word in segment['words']]
    unaligned = sum(word['alignment'] == 'unaligned' for word in words)
    unassigned = sum(word['speaker'] is None for word in words)
    return {
        **{key: request[key] for key in ('schemaVersion', 'stage', 'jobId', 'inputId', 'inputSha256', 'sourceSha256', 'durationSeconds', 'config')},
        'language': 'en', 'segments': segments, 'speakerTurns': turns,
        'qualityStatus': 'complete' if unaligned == 0 and unassigned == 0 else 'needs_review',
        'metrics': {
            'sourceMinutes': request['durationSeconds'] / 60, 'elapsedSeconds': time.monotonic() - started,
            'extractSeconds': extract_seconds, 'transcribeSeconds': transcribe_seconds,
            'alignSeconds': align_seconds, 'diarizeSeconds': diarize_seconds,
            'gpuSeconds': transcribe_seconds + align_seconds + diarize_seconds if device == 'cuda' else 0,
            'wordCount': len(words), 'unalignedWordCount': unaligned, 'unassignedSpeakerCount': unassigned,
        },
        'runtime': {
            **{name: importlib.metadata.version(name) for name in ('whisperx', 'torch', 'torchaudio', 'pyannote.audio', 'faster-whisper', 'ctranslate2')},
            'sileroRevision': SILERO_REVISION,
        },
    }


def main() -> int:
    try:
        payload = sys.stdin.read(128 * 1024 + 1)
        if len(payload.encode()) > 128 * 1024:
            raise StageError('The transcription request is too large.')
        request = validate_request(json.loads(payload))
        with contextlib.redirect_stdout(sys.stderr):
            result = process(request)
        sys.stdout.write(json.dumps(result, allow_nan=False) + '\n')
        return 0
    except (StageError, json.JSONDecodeError) as error:
        sys.stderr.write(str(error) + '\n')
    except Exception:
        # Model exceptions can contain credentials or signed URLs. Keep them out of logs.
        sys.stderr.write('The speech or speaker model failed. Check model access, available memory, and installed versions, then retry.\n')
    return 1


if __name__ == '__main__':
    raise SystemExit(main())
