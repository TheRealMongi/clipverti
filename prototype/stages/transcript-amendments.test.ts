import { expect, it } from 'vitest';
import { applyTranscriptAmendments } from './transcript-amendments.ts';

function fixture() {
  const words = [
    {text: "I'm", start: 1, end: 1.2, speaker: 'SPEAKER_00', alignment: 'aligned'},
    {text: 'gonna', start: 1.2, end: 1.4, speaker: 'SPEAKER_00', alignment: 'aligned'},
    {text: 'gonna', start: null, end: null, speaker: 'SPEAKER_00', alignment: 'unaligned'},
    {text: 'trust.', start: 1.4, end: 2, speaker: 'SPEAKER_00', alignment: 'aligned'},
  ];
  const base = {schemaVersion: 1, stage: 'transcription', jobId: 'test', inputId: 'LOCAL-11',
    inputSha256: 'a'.repeat(64), sourceSha256: 'b'.repeat(64), durationSeconds: 1800, language: 'en',
    config: {provider: 'deepgram', model: 'nova-3', diarizationModel: 'nova-3', modelVersions: {nova: '3'},
      adapterVersion: 1, requestId: '00000000-0000-4000-8000-000000000000', rawResponseSha256: 'd'.repeat(64)},
    segments: [{start: 1, end: 2, text: "I'm gonna gonna trust.", words}],
    speakerTurns: [{start: 1, end: 2, speaker: 'SPEAKER_00'}], qualityStatus: 'needs_review', runtime: {test: '1'},
    metrics: {sourceMinutes: 30, elapsedSeconds: 1, extractSeconds: null, transcribeSeconds: null, alignSeconds: null,
      diarizeSeconds: null, gpuSeconds: null, wordCount: 4, unalignedWordCount: 1, unassignedSpeakerCount: 0}};
  const review = {schemaVersion: 1, inputId: 'LOCAL-11', sourceSha256: 'b'.repeat(64), baseTranscriptSha256: 'c'.repeat(64),
    reviewedBy: 'Project owner', reviewedAt: '2026-10-18T00:00:00Z', ownerNotes: 'Owner confirms one gonna.', edits: [
      {startWordIndex: 1, expectedWords: words.slice(1, 3), replacementWords: [words[1]!],
        reviewId: 'timing-01', reason: 'One occurrence confirmed.', alignmentEvidenceSha256: 'e'.repeat(64)},
    ]};
  return {base, review};
}

it('removes a confirmed duplicate against original indices, updates counts and preserves original evidence', () => {
  const {base, review} = fixture(), before = structuredClone(base);
  const output = applyTranscriptAmendments(base, review, 'c'.repeat(64));
  expect(base).toEqual(before);
  expect(output.result.segments[0]!.text).toBe("I'm gonna trust.");
  expect(output.result.metrics.wordCount).toBe(3);
  expect(output.result.metrics.unalignedWordCount).toBe(0);
  expect(output.result.qualityStatus).toBe('complete');
  expect(output.result.speakerTurns).toEqual(base.speakerTurns);
  expect(output.result.metrics.gpuSeconds).toBeNull();
  expect(applyTranscriptAmendments(base, review, 'c'.repeat(64))).toEqual(output);
});

it('rejects stale evidence, conflicting edits and invalid replacement timing or speaker IDs', () => {
  const {base, review} = fixture(), edit = review.edits[0]!;
  expect(() => applyTranscriptAmendments(base, review, 'f'.repeat(64))).toThrow('different transcript');
  for (const changed of [
    {...review, sourceSha256: 'f'.repeat(64)},
    {...review, edits: [edit, edit]},
    {...review, edits: [{...edit, startWordIndex: 20}]},
    {...review, edits: [{...edit, expectedWords: [{...edit.expectedWords[0]!, text: 'wrong'}]}]},
    {...review, edits: [{...edit, replacementWords: [{...edit.replacementWords[0]!, end: 0}]}]},
    {...review, edits: [{...edit, replacementWords: [{...edit.replacementWords[0]!, start: 0, end: .5}]}]},
    {...review, edits: [{...edit, replacementWords: [{...edit.replacementWords[0]!, speaker: 'SPEAKER_99'}]}]},
  ]) expect(() => applyTranscriptAmendments(base, changed, 'c'.repeat(64))).toThrow();
});

it('represents confirmed overlapping phrases in separate ordered segments without shifting other speech', () => {
  const {base, review} = fixture();
  const edit = {...review.edits[0]!, startWordIndex: 2, expectedWords: base.segments[0]!.words.slice(2),
    replacementWords: [{text: 'Hello.', start: 1.1, end: 1.6, speaker: 'SPEAKER_00', alignment: 'aligned'}],
    separateSegment: true};
  const output = applyTranscriptAmendments(base, {...review, edits: [edit]}, 'c'.repeat(64)).result;
  expect(output.segments).toHaveLength(2);
  expect(output.segments[0]!.words).toEqual(base.segments[0]!.words.slice(0, 2));
  expect(output.segments[1]!.start).toBe(1.1);
  expect(output.segments[0]!.end).toBe(1.4);
});
