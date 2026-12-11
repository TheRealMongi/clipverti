import { createHash } from 'node:crypto';
import { z } from 'zod';
import { transcriptSchema, wordSchema } from './transcript-schema.ts';

const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const transcriptAmendmentSchema = z.object({
  schemaVersion: z.literal(1), inputId: z.string().min(1), sourceSha256: hash,
  baseTranscriptSha256: hash, reviewedBy: z.literal('Project owner'),
  reviewedAt: z.iso.datetime(), ownerNotes: z.string().min(1),
  edits: z.array(z.object({
    startWordIndex: z.number().int().nonnegative(),
    expectedWords: z.array(wordSchema).min(1), replacementWords: z.array(wordSchema).min(1),
    reviewId: z.string().min(1), reason: z.string().min(1), alignmentEvidenceSha256: hash,
    separateSegment: z.boolean().optional(),
  }).strict()).min(1),
}).strict();

/** Original indices refer to the checksum-bound base, including when edits change word counts. */
export function applyTranscriptAmendments(value: unknown, reviewValue: unknown, baseHash: string) {
  const base = transcriptSchema.parse(value), review = transcriptAmendmentSchema.parse(reviewValue);
  if (review.inputId !== base.inputId || review.sourceSha256 !== base.sourceSha256
    || review.baseTranscriptSha256 !== hash.parse(baseHash)) throw new Error('Word review belongs to different transcript evidence.');
  const result = structuredClone(base);
  const edits = [...review.edits].sort((a, b) => a.startWordIndex - b.startWordIndex);
  let lastEnd = 0;
  const locations = edits.map(edit => {
    if (edit.startWordIndex < lastEnd) throw new Error('Reviewed word spans overlap.');
    lastEnd = edit.startWordIndex + edit.expectedWords.length;
    let offset = 0;
    for (let index = 0; index < base.segments.length; index++) {
      const segment = base.segments[index]!;
      if (edit.startWordIndex >= offset && edit.startWordIndex < offset + segment.words.length) {
        const local = edit.startWordIndex - offset;
        if (local + edit.expectedWords.length > segment.words.length
          || JSON.stringify(segment.words.slice(local, local + edit.expectedWords.length)) !== JSON.stringify(edit.expectedWords)) {
          throw new Error('Reviewed span differs from base words or crosses a segment boundary.');
        }
        return {edit, segmentIndex: index, local};
      }
      offset += segment.words.length;
    }
    throw new Error('Reviewed word index is outside the transcript.');
  });
  result.segments = base.segments.flatMap((segment, segmentIndex) => {
    const changes = locations.filter(item => item.segmentIndex === segmentIndex);
    if (!changes.length) return [structuredClone(segment)];
    const chunks: z.infer<typeof wordSchema>[][] = [];
    let buffer: z.infer<typeof wordSchema>[] = [], cursor = 0;
    for (const {edit, local} of changes) {
      buffer.push(...structuredClone(segment.words.slice(cursor, local)));
      if (edit.separateSegment) {
        if (buffer.length) chunks.push(buffer);
        chunks.push(structuredClone(edit.replacementWords));
        buffer = [];
      } else buffer.push(...structuredClone(edit.replacementWords));
      cursor = local + edit.expectedWords.length;
    }
    buffer.push(...structuredClone(segment.words.slice(cursor)));
    if (buffer.length) chunks.push(buffer);
    return chunks.map(words => {
      const timed = words.filter(word => word.start !== null && word.end !== null);
      return {start: timed.length ? Math.min(...timed.map(word => word.start!)) : segment.start,
        end: timed.length ? Math.max(...timed.map(word => word.end!)) : segment.end,
        text: words.map(word => word.text).join(' '), words};
    });
  });
  const words = result.segments.flatMap(segment => segment.words);
  result.metrics.wordCount = words.length;
  result.metrics.unassignedSpeakerCount = words.filter(word => word.speaker === null).length;
  result.metrics.unalignedWordCount = words.filter(word => word.alignment === 'unaligned').length;
  result.qualityStatus = result.metrics.unassignedSpeakerCount || result.metrics.unalignedWordCount ? 'needs_review' : 'complete';
  const reviewSha256 = createHash('sha256').update(JSON.stringify(review)).digest('hex');
  result.runtime = {...result.runtime, wordReviewSha256: reviewSha256};
  return {result: transcriptSchema.parse(result), reviewSha256};
}
