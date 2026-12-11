import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, expect, it } from 'vitest';
import { defaultReframeConfig, invokeReframe, reframe } from './reframe.ts';
import { reframeRequestSchema, validateReframe } from './reframe-schema.ts';
const folders: string[] = [];
afterEach(async () => {for (const folder of folders.splice(0)) await rm(folder, {recursive: true, force: true});});
async function fixture() {
  const folder = await mkdtemp(join(tmpdir(), 'clipverti-reframe-')); folders.push(folder);
  const config = await defaultReframeConfig();
  const request = reframeRequestSchema.parse({schemaVersion: 1, stage: 'reframing', inputId: 'TEST',
    sourceSha256: 'a'.repeat(64), analysisSha256: 'b'.repeat(64), snappingSha256: 'c'.repeat(64), transcriptSha256: 'd'.repeat(64),
    durationSeconds: 20, config, media: {width: 1280, height: 720, sampleWidth: 640, sampleHeight: 360,
      audioPresent: true, sourceOriginSeconds: 0, videoEndSeconds: 20},
    shots: [{start: 0, end: 20, cutScore: null}],
    faceSamples: Array.from({length: 40}, (_, i) => ({time: i / 2, truncated: false,
      faces: [{x: .3 + i * .001, y: .2, width: .12, height: .3, confidence: .95}]})),
    clips: [{rank: 1, start: 0, end: 20}]});
  return {folder, request, python: fileURLToPath(new URL('../.venv/bin/python', import.meta.url))};
}
it('runs the native worker and validates full 9:16 coverage with smooth face-following motion', async () => {
  const f = await fixture(); const result = validateReframe(await invokeReframe(f.request, f.python), f.request);
  expect(result.clips[0]!.segments).toHaveLength(40);
  expect(result.clips[0]!.segments.every(s => s.layout === 'crop')).toBe(true);
  expect(result.clips[0]!.segments.at(-1)!.fromCrop!.x).toBeGreaterThan(result.clips[0]!.segments[0]!.fromCrop!.x);
});
it('rejects modified identity, geometry, containment, speed, coverage and fabricated observations', async () => {
  const f = await fixture(); const result = validateReframe(await invokeReframe(f.request, f.python), f.request);
  for (const mutate of [
    (r: typeof result) => {r.sourceSha256 = 'f'.repeat(64);},
    (r: typeof result) => {r.clips[0]!.segments[0]!.fromCrop!.width = .9;},
    (r: typeof result) => {r.clips[0]!.segments[0]!.fromCrop!.x = .8;},
    (r: typeof result) => {r.clips[0]!.segments[0]!.toCrop!.x += .2;},
    (r: typeof result) => {r.clips[0]!.segments[0]!.end = .1;},
    (r: typeof result) => {r.clips[0]!.segments[0]!.observationStart = .1;},
    (r: typeof result) => {r.clips[0]!.segments[0]!.faceStart!.x = .1;},
  ]) {const changed = structuredClone(result); mutate(changed); expect(() => validateReframe(changed, f.request)).toThrow();}
});
it('reuses matching saved evidence and refuses corruption or a changed worker fingerprint', async () => {
  const f = await fixture(); let calls = 0;
  const options = {python: f.python, outputDir: f.folder, worker: async (...args: Parameters<typeof invokeReframe>) => {calls++; return invokeReframe(...args);}};
  const first = await reframe(f.request, options); expect(first.reused).toBe(false);
  expect((await reframe(f.request, options)).reused).toBe(true); expect(calls).toBe(1);
  await writeFile(first.path, '{broken');
  await expect(reframe(f.request, options)).rejects.toThrow('will not be overwritten');
  expect(await readFile(first.path, 'utf8')).toBe('{broken');
  await expect(reframe({...f.request, config: {...f.request.config, workerSha256: 'f'.repeat(64)}}, options)).rejects.toThrow('checksum changed');
});
it('implements the native full-frame blurred fallback rather than inventing a crop without a face', async () => {
  const f = await fixture(); const request = {...f.request, faceSamples: f.request.faceSamples.map(s => ({...s, faces: []}))};
  const result = validateReframe(await invokeReframe(request, f.python), request);
  expect(result.clips[0]!.segments.every(s => s.layout === 'blurred_background' && s.fromCrop === null)).toBe(true);
  expect(result.fallback).toEqual({background: 'cover_blur', foreground: 'contain_full_frame', blurSigma: 20});
});

it('suppresses brief crop bursts while preserving safe long crops and immediate face-loss fallback', async () => {
  const f = await fixture();
  // A face loss at .5s produces a short initial crop followed by stable reacquisition.
  f.request.faceSamples[1]!.faces = [];
  const baseline = validateReframe(await invokeReframe(f.request, f.python), f.request);
  const request = reframeRequestSchema.parse({...f.request, config: {...f.request.config, minCropRunSeconds: 2}});
  const revised = validateReframe(await invokeReframe(request, f.python), request);
  const a = baseline.clips[0]!.segments, b = revised.clips[0]!.segments;
  expect(a[0]!.layout).toBe('crop');
  expect(b[0]!.reason).toBe('short_crop_run');
  expect(b[1]!.layout).toBe('blurred_background');
  expect(b.some(s => s.layout === 'crop')).toBe(true);
  for (let i = 0; i < a.length; i++) {
    expect([b[i]!.start, b[i]!.end, b[i]!.shotIndex]).toEqual([a[i]!.start, a[i]!.end, a[i]!.shotIndex]);
    if (b[i]!.layout === 'crop' || a[i]!.layout !== 'crop') expect(b[i]).toEqual(a[i]);
  }
  const bypassed = structuredClone(revised);
  bypassed.clips[0]!.segments[0] = structuredClone(a[0]!);
  expect(() => validateReframe(bypassed, request)).toThrow();
  expect(() => validateReframe(revised, f.request)).toThrow();
});

it('keeps a crop exactly at the dwell threshold and falls back immediately at video end', async () => {
  const f = await fixture();
  const request = reframeRequestSchema.parse({...f.request,
    config: {...f.request.config, minCropRunSeconds: 2},
    media: {...f.request.media, videoEndSeconds: 2}, faceSamples: f.request.faceSamples.slice(0, 4)});
  const result = validateReframe(await invokeReframe(request, f.python), request);
  expect(result.clips[0]!.segments.filter(s => s.end <= 2).every(s => s.layout === 'crop')).toBe(true);
  expect(result.clips[0]!.segments.find(s => s.start === 2)!.layout).toBe('unavailable');
  expect(result.clips[0]!.qualityStatus).toBe('needs_review');
  for (const minimum of [0, -1, 6, Infinity]) {
    expect(() => reframeRequestSchema.parse({...request, config: {...request.config, minCropRunSeconds: minimum}})).toThrow();
  }
});
