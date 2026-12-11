import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { analyze, defaultAnalysisConfig } from './analyze.ts';
import { analysisRequestSchema, validateAnalysis } from './analysis-schema.ts';
import { checksum } from './transcription-input.ts';
const folders: string[] = [];
afterEach(async () => {for (const p of folders.splice(0)) await rm(p, {force: true, recursive: true});});
async function fixture() {
  const folder = await mkdtemp(join(tmpdir(), 'clipverti-analysis-')); folders.push(folder);
  const source = join(folder, 'source.mp4'), model = join(folder, 'model.onnx');
  await writeFile(source, 'source'); await writeFile(model, 'model');
  const request = analysisRequestSchema.parse({schemaVersion: 1, stage: 'analysis', jobId: 'analysis-test', inputId: 'TEST',
    inputPath: source, inputSha256: await checksum(source), sourceSha256: await checksum(source),
    transcriptSha256: 'c'.repeat(64), durationSeconds: 2,
    config: {...await defaultAnalysisConfig(), modelPath: model, modelSha256: await checksum(model)}});
  const {inputPath: _, ...identity} = request;
  const result = {...identity, media: {width: 640, height: 360, sampleWidth: 640, sampleHeight: 360, audioPresent: true, sourceOriginSeconds: 0, videoEndSeconds: 2},
    shots: [{start: 0, end: 1, cutScore: null}, {start: 1, end: 2, cutScore: 20}], silences: [{start: 1.5, end: 2}],
    faceSamples: [0, .5, 1, 1.5].map(time => ({time, faces: time < 1 ? [{x: .1, y: .1, width: .2, height: .3, confidence: .9}] : [], truncated: false})),
    metrics: {elapsedSeconds: 2, mediaPassSeconds: 1, faceInferenceSeconds: .5, cpuSeconds: 1,
      gpuSeconds: 0, billedUSD: null, sampleCount: 4, samplesWithFaces: 2}, runtime: {test: '1'}};
  return {folder, request, result, source, model};
}
it('validates source coverage, meaningful cuts/silence and empty face samples', async () => {
  const {request, result} = await fixture();
  expect(validateAnalysis(result, request).faceSamples[2]!.faces).toEqual([]);
  for (const bad of [
    {...result, transcriptSha256: 'd'.repeat(64)},
    {...result, shots: [{start: 0, end: 1, cutScore: null}]},
    {...result, silences: [{start: 2, end: 3}]},
    {...result, faceSamples: result.faceSamples.slice(1)},
    {...result, metrics: {...result.metrics, samplesWithFaces: 3}},
    {...result, faceSamples: result.faceSamples.map((s, i) => i ? s : {...s, faces: [{x: .9, y: .1, width: .2, height: .3, confidence: .9}]})},
    {...result, config: {...result.config, shotThreshold: 12}},
  ]) expect(() => validateAnalysis(bad, request)).toThrow();
});
it('reuses only validated matching analysis and refuses corrupt artifacts or changed media', async () => {
  const f = await fixture(); let calls = 0;
  const options = {python: 'unused-test-worker', timeoutMs: 1000, outputDir: f.folder,
    worker: async () => {calls++; return f.result;}};
  const first = await analyze(f.request, options);
  expect(first.reused).toBe(false);
  expect((await analyze(f.request, options)).reused).toBe(true);
  expect(calls).toBe(1);
  await writeFile(first.path, '{invalid');
  await expect(analyze(f.request, options)).rejects.toThrow('will not be overwritten');
  expect(await readFile(first.path, 'utf8')).toBe('{invalid');
  await writeFile(f.source, 'changed');
  await expect(analyze(f.request, options)).rejects.toThrow('source changed');
  expect(calls).toBe(1);
});
it('does not publish a worker result belonging to another transcript', async () => {
  const f = await fixture();
  await expect(analyze(f.request, {python: 'test', timeoutMs: 1000, outputDir: f.folder,
    worker: async () => ({...f.result, transcriptSha256: 'e'.repeat(64)})})).rejects.toThrow('identity differs');
});

it('retains full audio coverage while recording an explicitly shorter video stream', async () => {
  const {request, result} = await fixture();
  const withTail = {...result, media: {...result.media, videoEndSeconds: .8},
    faceSamples: result.faceSamples.slice(0, 2), metrics: {...result.metrics, sampleCount: 2, samplesWithFaces: 2}};
  const checked = validateAnalysis(withTail, request);
  expect(checked.durationSeconds).toBe(2);
  expect(checked.media.videoEndSeconds).toBe(.8);
  expect(checked.silences).toEqual([{start: 1.5, end: 2}]);
  expect(() => validateAnalysis({...withTail, faceSamples: result.faceSamples}, request)).toThrow();
  const {videoEndSeconds: _, ...unknownEnd} = withTail.media;
  expect(() => validateAnalysis({...withTail, media: unknownEnd}, request)).toThrow();
});
