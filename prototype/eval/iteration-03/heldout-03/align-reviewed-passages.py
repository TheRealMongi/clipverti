"""Offline timing evidence for three owner-reviewed excerpts; never edits transcripts."""
import hashlib
import json
import math
import os
from pathlib import Path
import socket
import time

ROOT = Path(__file__).resolve().parents[3]
CACHE = ROOT / '.model-cache'
os.environ.update(TORCH_HOME=str(CACHE / 'torch'), HF_HOME=str(CACHE),
                  HF_HUB_OFFLINE='1', TRANSFORMERS_OFFLINE='1', OMP_NUM_THREADS='2',
                  NLTK_DATA=str(CACHE / 'nltk'))

def deny_network(*args, **kwargs):
    raise RuntimeError('Network access is disabled for local timing alignment.')

socket.socket.connect = deny_network
socket.create_connection = deny_network
checkpoint = CACHE / 'torch/hub/checkpoints/wav2vec2_fairseq_base_ls960_asr_ls960.pth'
assert checkpoint.is_file(), 'Required alignment checkpoint is not cached.'
review = ROOT / 'outputs/reviews/HELDOUT-03/transcript-timing'
manifest = json.loads((review / 'review-manifest.json').read_text())
scope_folder = Path(__file__).parent / 'transcription-scope/curl-retry'
scope_ref = json.loads((scope_folder / 'scope-ref.json').read_text())
normalized_path = scope_folder / ('execution-' + scope_ref['sha256']) / 'HELDOUT-03.normalized.json'
digest = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
assert digest(normalized_path) == manifest['normalizedSha256']
normalized = json.loads(normalized_path.read_text())
output = review / 'alignment-evidence.json'
assert not output.exists(), 'Alignment evidence already exists; inspect it instead of overwriting.'
import torch
import whisperx
torch.set_num_threads(2)
started = time.monotonic()
print('Loading cached English alignment model on CPU; network disabled.', flush=True)
model, metadata = whisperx.load_align_model('en', 'cpu', model_name='WAV2VEC2_ASR_BASE_960H',
                                          model_dir=str(checkpoint.parent), model_cache_only=True)
results = []
for clip in manifest['clips']:
    audio_path = Path(clip['path'])
    assert digest(audio_path) == clip['sha256']
    tokens = []
    for index, word in enumerate(normalized['words']):
        issue = next((item for item in normalized['reviewIssues'] if item['wordIndex'] == index), None)
        start = word['start'] if word['start'] is not None else issue['rawStart']
        end = word['end'] if word['end'] is not None else issue['rawEnd']
        if start < clip['sourceStart'] or end > clip['sourceEnd']:
            continue
        if index == 666:
            tokens.append('there')
        tokens.append('one.' if index == 6425 else word['text'])
    text = ' '.join(tokens)
    audio = whisperx.load_audio(str(audio_path))
    duration = len(audio) / 16000
    print(f"Aligning passage {clip['id']} ({duration:.1f} seconds).", flush=True)
    aligned = whisperx.align([{'start': 0, 'end': duration, 'text': text}], model, metadata,
                            audio, 'cpu', interpolate_method='ignore', return_char_alignments=False)
    words = aligned['word_segments']
    assert len(words) == len(tokens), 'Alignment changed the expected word count.'
    for word in words:
        assert all(isinstance(word.get(k), (int, float)) and math.isfinite(word[k]) for k in ['start', 'end'])
        assert 0 <= word['start'] < word['end'] <= duration
    results.append({'passageId': clip['id'], 'excerptSha256': clip['sha256'],
                    'sourceOffsetSeconds': clip['sourceStart'], 'text': text, 'words': words})
evidence = {'stage': 'reviewed_passage_alignment_evidence', 'normalizedSha256': digest(normalized_path),
            'modelSha256': digest(checkpoint), 'device': 'cpu', 'threads': 2, 'externalRequests': 0,
            'elapsedSeconds': time.monotonic() - started, 'passages': results,
            'status': 'measured_alignment_pending_inspection', 'transcriptModified': False}
with output.open('x') as stream:
    json.dump(evidence, stream, indent=2)
print(f'Saved timing evidence for {len(results)} passages; transcript unchanged.', flush=True)
