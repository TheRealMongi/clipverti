import {expect, it} from 'vitest';
import {preservesRequestedTrim, observedFrameGap} from './owner-edit-recovery.ts';

it('rejects snapping that restores the removed last second of a rendered clip', () => {
  const reference = {start: 152.443958, end: 179.637792};
  const request = {...reference, end: reference.end - 1};
  expect(preservesRequestedTrim(request, reference, reference)).toBe(false);
  expect(preservesRequestedTrim(request, request, reference)).toBe(true);
});
it('rejects restoring a removed opening while allowing a real enclosing revised range', () => {
  const reference = {start: 208.76, end: 257.44}, request = {start: 224.76, end: 257.44};
  expect(preservesRequestedTrim(request, reference, reference)).toBe(false);
  expect(preservesRequestedTrim(request, {...request, start: 224.72}, reference)).toBe(true);
});
it('derives frame-room preference from measured schedules, including the exclusive end boundary', () => {
  expect(observedFrameGap([{frameTimes: [1, 1.04, 1.08], endBoundaryFrame: 1.12}])).toBeCloseTo(.04);
  expect(observedFrameGap([{frameTimes: [1, 1.04], endBoundaryFrame: 1.12}])).toBeCloseTo(.08);
  expect(() => observedFrameGap([])).toThrow();
  expect(() => observedFrameGap([{frameTimes: [1, 1], endBoundaryFrame: 1.04}])).toThrow();
});
