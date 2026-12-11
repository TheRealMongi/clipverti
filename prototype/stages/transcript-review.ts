import { createHash } from 'node:crypto';
import { z } from 'zod';
import { transcriptSchema } from './transcript-schema.ts';

const hash = z.string().regex(/^[a-f0-9]{64}$/);
const speaker = z.string().regex(/^SPEAKER_\d+$/);
export const speakerCorrectionSchema = z.object({
  schemaVersion: z.literal(1), inputId: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),
  sourceSha256: hash, originalTranscriptSha256: hash,
  reviewedBy: z.literal('Project owner'), reviewedAt: z.iso.datetime(),
  ownerNotes: z.string().min(1), speakerNames: z.record(speaker, z.string().trim().min(1)),
  additionalSpeakers: z.array(z.object({speaker, name: z.string().trim().min(1),
    reviewId: z.string().min(1)}).strict()).optional(),
  assignments: z.array(z.object({
    wordIndex: z.number().int().nonnegative(), expectedText: z.string().min(1),
    previousSpeaker: speaker.nullable(), speaker,
    reviewId: z.string().min(1), reason: z.string().min(1),
  }).strict()).min(1),
}).strict().superRefine((review, ctx) => {
  if (new Set(review.assignments.map(item => item.wordIndex)).size !== review.assignments.length) {
    ctx.addIssue({code: 'custom', message: 'Each reviewed word must appear once.'});
  }
});

/** Apply only explicit, checksum-bound owner assignments; preserve words, times and model evidence. */
export function applySpeakerCorrections(transcriptValue: unknown, reviewValue: unknown, originalHash: string) {
  const original = transcriptSchema.parse(transcriptValue);
  const review = speakerCorrectionSchema.parse(reviewValue);
  if (review.inputId !== original.inputId || review.sourceSha256 !== original.sourceSha256
    || review.originalTranscriptSha256 !== hash.parse(originalHash)) throw new Error('Speaker review belongs to different transcript evidence.');
  const result = structuredClone(original), words = result.segments.flatMap(segment => segment.words);
  const knownSpeakers = new Set(original.speakerTurns.map(turn => turn.speaker));
  for (const item of original.reviewedSpeakers ?? []) knownSpeakers.add(item.speaker);
  for (const item of review.additionalSpeakers ?? []) {
    if (knownSpeakers.has(item.speaker) || review.speakerNames[item.speaker] !== item.name
      || !review.assignments.some(assignment => assignment.speaker === item.speaker && assignment.reviewId === item.reviewId)) {
      throw new Error('New reviewed speakers need distinct IDs, matching names and an explicit reviewed utterance.');
    }
    knownSpeakers.add(item.speaker);
  }
  if (review.additionalSpeakers?.length) result.reviewedSpeakers = [
    ...(original.reviewedSpeakers ?? []), ...review.additionalSpeakers,
  ];
  for (const assignment of review.assignments) {
    const word = words[assignment.wordIndex];
    if (!word || word.text !== assignment.expectedText || word.speaker !== assignment.previousSpeaker) {
      throw new Error('Reviewed word text, index or previous speaker does not match the original.');
    }
    if (!knownSpeakers.has(assignment.speaker) || !review.speakerNames[assignment.speaker]) {
      throw new Error('Review must identify a known speaker explicitly.');
    }
    word.speaker = assignment.speaker;
  }
  const reviewSha256 = createHash('sha256').update(JSON.stringify(review)).digest('hex');
  result.metrics.unassignedSpeakerCount = words.filter(word => word.speaker === null).length;
  result.qualityStatus = result.metrics.unassignedSpeakerCount || result.metrics.unalignedWordCount ? 'needs_review' : 'complete';
  result.runtime = {...result.runtime, speakerReviewSha256: reviewSha256};
  // Speaker turns retain the original detector output; reviewed word labels take precedence.
  return {result: transcriptSchema.parse(result), reviewSha256};
}
