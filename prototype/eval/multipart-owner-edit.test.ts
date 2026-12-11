import {describe, expect, it} from 'vitest';
import {editorialIntervals, editorialPlanSchema} from './multipart-owner-edit.ts';
const word = (text: string, start: number, end: number) => ({text, start, end, speaker: 'SPEAKER_00', alignment: 'aligned' as const});
describe('owner-authorized editorial word/shot boundaries', () => {
  it('preserves all selected words and narrows the opening around a shot guard', () => {
    const words = [word('Before.', 1, 2), word('So', 2.43, 2.55), word('Rome,', 3, 3.362), word('if', 3.522, 3.6)];
    const result = editorialIntervals({start: 2.43, end: 3.362, firstWordIndex: 1, lastWordIndex: 2}, words, [2.28]);
    expect(result.startInterval.min).toBeCloseTo(2.4);
    expect(result.startInterval.max).toBe(2.43);
    expect(result.endInterval).toEqual({min: 3.362, max: 3.522});
  });
  it('rejects word-interior edits, overlaps and shot-transition edits', () => {
    const words = [word('Before.', 1, 2), word('So', 2.43, 2.55), word('Rome,', 3, 3.362), word('if', 3.522, 3.6)];
    const part = {start: 2.43, end: 3.362, firstWordIndex: 1, lastWordIndex: 2};
    expect(() => editorialIntervals({...part, start: 2.5}, words, [])).toThrow('reviewed words');
    expect(() => editorialIntervals(part, [{...words[0]!, end: 2.5}, ...words.slice(1)], [])).toThrow('safe editorial word gap');
    expect(() => editorialIntervals(part, words, [2.48])).toThrow('shot-change review');
  });
  it('accepts recorded UTC offsets but rejects absent authorization or a different scope', () => {
    const ref = {path: '/fixture.json', sha256: 'a'.repeat(64)};
    const value = {schemaVersion: 1, stage: 'owner_authorized_multipart_edit', inputId: 'LOCAL-05', originalRank: 1,
      transcript: ref, analysis: ref, approval: {answer: 'yes', scope: 'prepare_for_owner_review',
        question: 'Prepare these approved parts?', receivedAt: '2026-11-08T01:20:00+00:00'},
      parts: [{start: 1, end: 21, firstWordIndex: 1, lastWordIndex: 5}, {start: 30, end: 40, firstWordIndex: 9, lastWordIndex: 12}],
      editorialReview: {keptClauseFirstWord: 9, keptClauseLastWord: 12, keptClauseText: 'A complete clause,',
        omittedQualifierFirstWord: 13, omittedQualifierLastWord: 16, omittedQualifierText: 'and its aside.',
        internalJoinReason: 'Owner removed the aside.', completeOuterEndingReason: 'Retains the complete independent clause.'}, outputDir: '/tmp/review'};
    expect(editorialPlanSchema.safeParse(value).success).toBe(true);
    expect(editorialPlanSchema.safeParse({...value, approval: {...value.approval, scope: 'publish'}}).success).toBe(false);
    expect(editorialPlanSchema.safeParse({...value, approval: {...value.approval, answer: undefined}}).success).toBe(false);
  });
});
