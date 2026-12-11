import { expect, it } from 'vitest';
import { applySpeakerCorrections } from './transcript-review.ts';

function fixture() {
  const original = {schemaVersion: 1, stage: 'transcription', jobId: 'transcription-LOCAL-05', inputId: 'LOCAL-05',
    inputSha256: 'a'.repeat(64), sourceSha256: 'b'.repeat(64), durationSeconds: 1800, language: 'en',
    config: {model: 'medium.en', alignmentModel: 'WAV2VEC2_ASR_BASE_960H', diarizationModel: 'pyannote/speaker-diarization-community-1',
      device: 'cpu', computeType: 'int8', batchSize: 4, threads: 4, engineVersion: '3.8.6'},
    segments: [{start: 0, end: 2, text: 'My goodness!', words: [
      {text: 'My', start: 0, end: .5, speaker: null, alignment: 'aligned'},
      {text: 'goodness!', start: .5, end: 2, speaker: 'SPEAKER_00', alignment: 'aligned'},
    ]}], speakerTurns: [{start: 0, end: 2, speaker: 'SPEAKER_00'}, {start: .5, end: 2, speaker: 'SPEAKER_01'}],
    qualityStatus: 'needs_review', runtime: {whisperx: '3.8.6'},
    metrics: {sourceMinutes: 30, elapsedSeconds: 5, extractSeconds: 1, transcribeSeconds: 1, alignSeconds: 1, diarizeSeconds: 1,
      gpuSeconds: 0, wordCount: 2, unalignedWordCount: 0, unassignedSpeakerCount: 1}};
  const review = {schemaVersion: 1, inputId: 'LOCAL-05', sourceSha256: 'b'.repeat(64), originalTranscriptSha256: 'c'.repeat(64),
    reviewedBy: 'Project owner', reviewedAt: '2026-10-17T20:00:00Z', ownerNotes: 'Identified the guest and host by listening.',
    speakerNames: {SPEAKER_00: 'Guest', SPEAKER_01: 'Host'}, assignments: [
      {wordIndex: 0, expectedText: 'My', previousSpeaker: null, speaker: 'SPEAKER_01', reviewId: 'gap', reason: 'Owner identified host.'},
      {wordIndex: 1, expectedText: 'goodness!', previousSpeaker: 'SPEAKER_00', speaker: 'SPEAKER_01', reviewId: 'gap', reason: 'Same host phrase.'},
    ]};
  return {original, review};
}

it('applies explicit speaker changes, preserves original evidence and leaves all text/timing untouched', () => {
  const {original, review} = fixture(), before = structuredClone(original);
  const corrected = applySpeakerCorrections(original, review, 'c'.repeat(64));
  expect(original).toEqual(before);
  expect(corrected.result.segments[0]!.words.map(word => word.speaker)).toEqual(['SPEAKER_01', 'SPEAKER_01']);
  expect(corrected.result.metrics.unassignedSpeakerCount).toBe(0);
  expect(corrected.result.qualityStatus).toBe('complete');
  expect(corrected.result.speakerTurns).toEqual(original.speakerTurns);
  expect(corrected.result.segments[0]!.words.map(({text, start, end}) => ({text, start, end})))
    .toEqual(original.segments[0]!.words.map(({text, start, end}) => ({text, start, end})));
  expect(applySpeakerCorrections(original, review, 'c'.repeat(64))).toEqual(corrected);
});

it('rejects stale evidence, wrong words, conflicting assignments and unidentified speakers', () => {
  const {original, review} = fixture();
  expect(() => applySpeakerCorrections(original, review, 'd'.repeat(64))).toThrow('different transcript');
  for (const changed of [
    {...review, inputId: 'LOCAL-07'},
    {...review, assignments: [{...review.assignments[0], expectedText: 'Different'}]},
    {...review, assignments: [{...review.assignments[0], previousSpeaker: 'SPEAKER_00'}]},
    {...review, assignments: [{...review.assignments[0], speaker: 'SPEAKER_99'}]},
    {...review, assignments: [review.assignments[0], review.assignments[0]]},
  ]) expect(() => applySpeakerCorrections(original, changed, 'c'.repeat(64))).toThrow();
});

it('registers an owner-identified character separately without inventing detected turns or merging model groups', () => {
  const {original, review} = fixture();
  const named = {...review, speakerNames: {...review.speakerNames, SPEAKER_08: 'Mike'},
    additionalSpeakers: [{speaker: 'SPEAKER_08', name: 'Mike', reviewId: 'gap'}],
    assignments: [{...review.assignments[0]!, speaker: 'SPEAKER_08'}]};
  const corrected = applySpeakerCorrections(original, named, 'c'.repeat(64)).result;
  expect(corrected.reviewedSpeakers).toEqual(named.additionalSpeakers);
  expect(corrected.speakerTurns).toEqual(original.speakerTurns);
  expect(corrected.segments[0]!.words.map(word => word.speaker)).toEqual(['SPEAKER_08', 'SPEAKER_00']);
  for (const additionalSpeakers of [
    [{speaker: 'SPEAKER_00', name: 'Guest', reviewId: 'gap'}],
    [{speaker: 'SPEAKER_08', name: 'Different person', reviewId: 'gap'}],
    [{speaker: 'SPEAKER_08', name: 'Mike', reviewId: 'unconfirmed'}],
    [named.additionalSpeakers[0], named.additionalSpeakers[0]],
  ]) expect(() => applySpeakerCorrections(original, {...named, additionalSpeakers}, 'c'.repeat(64))).toThrow();
});
