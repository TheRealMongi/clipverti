import {expect, it} from 'vitest';
import {reviewedContextEnd} from './reviewed-context-end.ts';

it('retains the measured overlapping word tail in the actual lecture question', () => {
  expect(reviewedContextEnd([{start: 566.85504, end: 568.61505},
    {start: 567.45996, end: 568.33997}])).toBe(568.61505);
});
it('does not fabricate an end for absent or invalid word measurements', () => {
  for (const words of [[], [{start: 1, end: 1}], [{start: -1, end: 2}],
    [{start: 1, end: Infinity}], [{start: NaN, end: 2}]]) expect(() => reviewedContextEnd(words)).toThrow();
  expect(reviewedContextEnd([{start: 1, end: 2}, {start: 3, end: 4}])).toBe(4);
});
