import {z} from 'zod';
const index = z.number().int().nonnegative();
export const sentenceAbandonmentSchema = z.object({fragmentFirstWordIndex: index, fragmentLastWordIndex: index,
  nextSentenceWordIndex: index, terminalWordIndex: index, contextText: z.string().min(1),
  reviewer: z.string().trim().min(1), reason: z.string().trim().min(1)}).strict();
export type SentenceAbandonment = z.infer<typeof sentenceAbandonmentSchema>;
type Word = {index: number; text: string; start: number; end: number; speaker: string};

/** Explicit reviewed abandonment; never turns an interrupted fragment into a complete sentence. */
export function validateReviewedAbandonments(words: Word[], values: SentenceAbandonment[], ends: (text: string) => boolean) {
  const result = new Map<number, SentenceAbandonment>(), fragments = new Set<number>();
  for (const value of values) {
    const a = words.findIndex(w => w.index === value.fragmentFirstWordIndex);
    const b = words.findIndex(w => w.index === value.fragmentLastWordIndex);
    const n = words.findIndex(w => w.index === value.nextSentenceWordIndex);
    const t = words.findIndex(w => w.index === value.terminalWordIndex);
    const speaker = words[a]?.speaker, fragment = words.slice(a, b + 1), between = words.slice(b + 1, n), next = words.slice(n, t + 1);
    if (a < 0 || b < a || n <= b + 1 || t < n || fragments.has(value.fragmentFirstWordIndex)
      || result.has(value.nextSentenceWordIndex) || (a > 0 && !ends(words[a - 1]!.text))
      || fragment.some(w => w.speaker !== speaker || ends(w.text))
      || between.some(w => w.speaker === speaker) || !between.some(w => ends(w.text))
      || next.some((w, i) => w.speaker !== speaker || (i < next.length - 1 && ends(w.text)))
      || !ends(words[t]!.text) || words.slice(a, t + 1).map(w => w.text).join(' ') !== value.contextText)
      throw new Error('Reviewed abandonment differs from exact interrupted/independent sentence context.');
    if (words.slice(a, n).some(w => w.end > words[n]!.start)) throw new Error('Reviewed abandonment crosses unfinished or overlapping speech.');
    result.set(value.nextSentenceWordIndex, value); fragments.add(value.fragmentFirstWordIndex);
  }
  return result;
}
