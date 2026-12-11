/** Measure an already reviewed lexical context; this does not infer sentence completion. */
export function reviewedContextEnd(words: readonly {start: number; end: number}[]): number {
  if (!words.length || words.some(w => !Number.isFinite(w.start) || !Number.isFinite(w.end)
    || w.start < 0 || w.end <= w.start)) throw new Error('Reviewed context needs valid measured word intervals.');
  // Word intervals can overlap: punctuation need not belong to the latest-ending word.
  return Math.max(...words.map(w => w.end));
}
