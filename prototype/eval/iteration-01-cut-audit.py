"""Audit the completed lecture pilot locally; never submit requests or render media."""
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
EVAL = ROOT / 'prototype/eval'
sys.path.insert(0, str(ROOT / 'prototype/stages'))
spec = importlib.util.spec_from_file_location('render_frames', ROOT / 'prototype/stages/render-frames.py')
frame_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(frame_module)


def reference(path):
    path = Path(path).resolve()
    return {'path': str(path), 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}


def verified(ref):
    if reference(ref['path'])['sha256'] != ref['sha256']:
        raise ValueError('Input evidence changed: ' + ref['path'])
    return json.loads(Path(ref['path']).read_text())


def main():
    os.nice(10)
    manifest_path = EVAL / 'iteration-01/manifest-e0c79d4ebdb3d496bba7b038c768101e99b29a5957225ac4b26802916867aad6.json'
    manifest = json.loads(manifest_path.read_text())
    completed_path = EVAL / 'iteration-01/curl-recovery/completed-result-audit.json'
    completed = json.loads(completed_path.read_text())
    selection_ref = {'path': completed['resultPath'], 'sha256': completed['resultSha256']}
    selection = verified(selection_ref)
    transcript = verified(manifest['transcript'])
    analysis = verified(manifest['analysis'])
    snapping_path = ROOT / 'prototype/outputs/selection/iteration-01-curl/snapped/ADDED-10-snapping-0c4bd670762dbcfa88cd43d630602e0bf57210b7440da7869c8cb6113daacf8f.json'
    snapping_ref = {'path': str(snapping_path), 'sha256': 'cc5b0bc73e45139bd05b30bd833ca1a11a8c1a00b51360840ef5c1db17112437'}
    snapping = verified(snapping_ref)
    for field in ['sourceSha256', 'transcriptSha256', 'analysisSha256', 'inputId']:
        if snapping[field] != selection[field]:
            raise ValueError('Selection and snapping identity mismatch')
    if snapping['selectionSha256'] != selection_ref['sha256']:
        raise ValueError('Snapping belongs to another selection')
    corpus_path = ROOT / 'prototype/corpus-manifest.json'
    corpus = json.loads(corpus_path.read_text())
    source = next(f for f in corpus['files'] if f['id'] == 'ADDED-10')
    if not source['duration_eligible'] or not corpus['permission_record']:
        raise ValueError('Missing eligible source or permission record')
    working = source['working_copy']
    source_ref = {'path': str(ROOT / working['path']), 'sha256': working['sha256']}
    if reference(source_ref['path']) != source_ref or source['sha256'] != selection['sourceSha256']:
        raise ValueError('Source identity mismatch')
    cuts = [d for d in snapping['decisions'] if d['status'] == 'snapped']
    # This projection supplies only frame-planner fields. It is not a reframing
    # result and grants no ready-to-render or editorial acceptance status.
    projection = {'media': analysis['media'], 'clips': [
        {'rank': d['proposal']['rank'], 'sourceStart': d['start'], 'sourceEnd': d['end'],
         'qualityStatus': 'ready'} for d in cuts]}
    frames = frame_module.prepare({'sourcePath': source_ref['path'], 'plan': projection, 'cuts': cuts})
    if reference(source_ref['path']) != source_ref:
        raise ValueError('Source changed during frame probe')
    words = [w for segment in transcript['segments'] for w in segment['words']]
    frame_by_rank = {f['rank']: f for f in frames['clips']}
    review_by_rank = {f['rank']: f for f in frames['reviews']}
    candidates = []
    for decision in snapping['decisions']:
        proposal = decision['proposal']
        rank = proposal['rank']
        native = frame_by_rank.get(rank)
        start, end = ((native['sourceStart'], native['sourceEnd']) if native else
                      (decision.get('start', proposal['start']), decision.get('end', proposal['end'])))
        selected_words = [w for w in words if w['end'] > start and w['start'] < end]
        if native:
            if not 20 - 1e-7 <= end - start <= 90 + 1e-7:
                raise ValueError('Native cut duration outside limits')
            if any(w['start'] + 1e-7 < t < w['end'] - 1e-7 for w in words for t in [start, end]):
                raise ValueError('Native frame boundary intersects a word')
        candidates.append({'rank': rank, 'proposal': proposal, 'snappingStatus': decision['status'],
                           'snappingReason': decision.get('reason'),
                           'frameStatus': 'safe' if native else ('needs_review' if rank in review_by_rank else 'not_eligible'),
                           'frameReason': review_by_rank.get(rank, {}).get('reason'),
                           'passageBasis': 'native_frame_interval' if native else 'unrenderable_reference_interval',
                           'passageStart': start, 'passageEnd': end,
                           'text': ' '.join(w['text'] for w in selected_words)})
    if len(candidates) != 10 or {c['rank'] for c in candidates} != set(range(1, 11)):
        raise ValueError('Candidates omitted or duplicated')
    result = {'schemaVersion': 1, 'stage': 'selection_iteration_01_cut_audit',
              'scope': 'Local cut/frame preflight only; no renders, editor verdicts or API requests.',
              'inputs': {'manifest': reference(manifest_path), 'completedAudit': reference(completed_path),
                         'selection': selection_ref, 'transcript': manifest['transcript'],
                         'analysis': manifest['analysis'], 'snapping': snapping_ref,
                         'corpus': reference(corpus_path), 'workingSource': source_ref},
              'implementations': [reference(Path(__file__)), reference(ROOT / 'prototype/stages/render-frames.py'),
                                  reference(ROOT / 'prototype/stages/render.py')],
              'candidateCount': 10, 'snappedCount': snapping['readyCount'],
              'snappingReviewCount': snapping['reviewCount'], 'nativeFrameSafeCount': len(frames['clips']),
              'nativeFrameReviewCount': len(frames['reviews']), 'frames': frames, 'candidates': candidates,
              'newEditorialKeepRate': None, 'completeCorpus': False}
    content = json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False) + '\n'
    folder = EVAL / 'iteration-01/cut-validation'
    folder.mkdir(parents=True, exist_ok=True, mode=0o700)
    path = folder / ('audit-' + hashlib.sha256(content.encode()).hexdigest() + '.json')
    if path.exists():
        if path.read_text() != content:
            raise ValueError('Existing audit differs')
    else:
        with path.open('x') as output:
            output.write(content)
    print(json.dumps({'path': str(path), 'snapped': snapping['readyCount'],
                      'nativeFrameSafe': len(frames['clips']), 'nativeFrameReview': frames['reviews']}))


if __name__ == '__main__':
    main()
