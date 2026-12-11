import {z} from 'zod';
const index = z.number().int().nonnegative();
export const sentenceReformulationSchema = z.object({fragmentFirstWordIndex: index, fragmentLastWordIndex: index,
  nextSentenceWordIndex: index, terminalWordIndex: index, contextText: z.string().min(1),
  sharedTerms: z.array(z.string().regex(/^[\p{L}\p{N}]{4,}$/u)).min(3),
  approval: z.literal('owner_approved_reviewed_self_reformulation'), reviewer: z.string().trim().min(1),
  reason: z.string().trim().min(1)}).strict();
export type SentenceReformulation = z.infer<typeof sentenceReformulationSchema>;
type Word = {index: number; text: string; start: number; end: number; speaker: string};
const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Source-specific reviewed self-reformulation, not a general pause or ellipsis rule. */
export function validateReviewedReformulations(words: Word[], values: SentenceReformulation[], ends: (text: string) => boolean) {
  const result = new Map<number, SentenceReformulation>(), fragments = new Set<number>();
  for (const value of values) {
    const a = words.findIndex(w => w.index === value.fragmentFirstWordIndex);
    const b = words.findIndex(w => w.index === value.fragmentLastWordIndex);
    const n = words.findIndex(w => w.index === value.nextSentenceWordIndex);
    const t = words.findIndex(w => w.index === value.terminalWordIndex);
    const speaker = words[a]?.speaker, fragment = words.slice(a, b + 1), resumed = words.slice(n, t + 1);
    const own = resumed.filter(w => w.speaker === speaker), terms = value.sharedTerms.map(normalize);
    if (a < 0 || b < a || n !== b + 1 || t < n || fragments.has(value.fragmentFirstWordIndex)
      || result.has(value.nextSentenceWordIndex) || value.approval !== 'owner_approved_reviewed_self_reformulation'
      || (a > 0 && !ends(words[a - 1]!.text))
      || fragment.some(w => w.speaker !== speaker || ends(w.text)) || !/(?:\.{2,}|…)$/u.test(words[b]!.text)
      || words[n]!.speaker !== speaker || words[t]!.speaker !== speaker || !ends(words[t]!.text)
      || own.slice(0, -1).some(w => ends(w.text))
      || new Set(terms).size !== terms.length || terms.some(term => !fragment.some(w => normalize(w.text) === term)
        || !own.some(w => normalize(w.text) === term))
      || words.slice(a, t + 1).map(w => w.text).join(' ') !== value.contextText)
      throw new Error('Reviewed reformulation differs from exact approved fragment/resumed context.');
    // Any interjected speaker must have completed their utterance inside the quoted passage.
    const others = new Map<string, Word[]>();
    for (const w of resumed) if (w.speaker !== speaker) {
      const stream = others.get(w.speaker) ?? []; stream.push(w); others.set(w.speaker, stream);
    }
    if ([...others.values()].some(stream => !ends(stream.at(-1)!.text))) throw new Error('Reviewed reformulation includes unfinished intervening speech.');
    if (fragment.some(w => w.end > words[n]!.start) || resumed.some(w => w.end > words[t]!.end))
      throw new Error('Reviewed reformulation crosses unfinished or overlapping speech.');
    result.set(value.nextSentenceWordIndex, value); fragments.add(value.fragmentFirstWordIndex);
  }
  return result;
}
