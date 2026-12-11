import {z} from 'zod';
const index = z.number().int().nonnegative();
export const sentenceRestartSchema = z.object({fragmentFirstWordIndex: index, restartWordIndex: index,
  terminalWordIndex: index, prefixWordCount: z.number().int().min(2).max(10),
  contextText: z.string().min(1), reviewer: z.string().trim().min(1), reason: z.string().trim().min(1)}).strict();
export type SentenceRestart = z.infer<typeof sentenceRestartSchema>;
type Word = {index: number; text: string; start: number; end: number; speaker: string};
const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Review evidence for a repeated clause after an interruption, never pause-based inference. */
export function validateReviewedRestarts(words: Word[], values: SentenceRestart[], ends: (text: string) => boolean) {
  const result = new Map<number, SentenceRestart>(), fragments = new Set<number>();
  for (const value of values) {
    const a = words.findIndex(w => w.index === value.fragmentFirstWordIndex);
    const r = words.findIndex(w => w.index === value.restartWordIndex);
    const z = words.findIndex(w => w.index === value.terminalWordIndex);
    const oldPrefix = words.slice(a, a + value.prefixWordCount), newPrefix = words.slice(r, r + value.prefixWordCount);
    const speaker = words[a]?.speaker, resumed = words.slice(r, z + 1), between = words.slice(a + value.prefixWordCount, r);
    if (a < 0 || r <= a + value.prefixWordCount - 1 || z < r + value.prefixWordCount - 1
      || result.has(value.restartWordIndex) || fragments.has(value.fragmentFirstWordIndex)
      || (a > 0 && !ends(words[a - 1]!.text))
      || oldPrefix.length !== value.prefixWordCount || newPrefix.length !== value.prefixWordCount
      || oldPrefix.some((w, i) => w.speaker !== speaker || newPrefix[i]!.speaker !== speaker
        || !normalize(w.text) || normalize(w.text) !== normalize(newPrefix[i]!.text) || ends(w.text))
      || !between.some(w => w.speaker !== speaker && ends(w.text))
      || resumed.some((w, i) => w.speaker !== speaker || (i < resumed.length - 1 && ends(w.text)))
      || !ends(words[z]!.text) || words.slice(a, z + 1).map(w => w.text).join(' ') !== value.contextText)
      throw new Error('Reviewed restart differs from exact interrupted/repeated clause context.');
    if (words.slice(a, r).some(w => w.end > words[r]!.start)) throw new Error('Reviewed restart crosses unfinished or overlapping speech.');
    result.set(value.restartWordIndex, value); fragments.add(value.fragmentFirstWordIndex);
  }
  return result;
}
