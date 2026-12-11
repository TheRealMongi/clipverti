import { execFile } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';
import { analyze, defaultAnalysisConfig, AnalysisCheckpointed } from './analyze.ts';
import { checksum } from './transcription-input.ts';
import { analysisRequestSchema } from './analysis-schema.ts';
import { publishTranscript } from './transcript-corpus.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const directory = resolve(root, 'prototype/outputs/analysis-smoke', randomUUID());
await mkdir(directory, {recursive: true, mode: 0o700});
const inputPath = resolve(directory, 'boundary.mkv');
await promisify(execFile)('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-n',
  '-f', 'lavfi', '-i', 'color=red:s=160x90:r=10:d=60', '-f', 'lavfi', '-i', 'color=blue:s=160x90:r=10:d=65',
  '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=16000:duration=125',
  '-filter_complex', '[0:v][1:v]concat=n=2:v=1:a=0[v]', '-map', '[v]', '-map', '2:a',
  '-af', "volume=0:enable='between(t,59.5,60.5)'", '-c:v', 'ffv1', '-threads', '2', '-c:a', 'pcm_s16le', inputPath], {maxBuffer: 65536});
const inputSha256 = await checksum(inputPath);
const request = analysisRequestSchema.parse({schemaVersion: 1, stage: 'analysis', jobId: 'analysis-CHECKPOINT', inputId: 'CHECKPOINT',
  inputPath, inputSha256, sourceSha256: inputSha256, transcriptSha256: createHash('sha256').update('controlled analysis transcript').digest('hex'),
  durationSeconds: 125, config: await defaultAnalysisConfig()});
const canonical = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b, 'en')).map(([key, v]) => [key, canonical(v)]));
  return value;
};
const key = createHash('sha256').update(JSON.stringify(canonical(request))).digest('hex');
const checkpointPath = resolve(root, 'prototype/outputs/analysis-checkpoints', key, '000000.json');
const options = {python: resolve(root, 'prototype/.venv/bin/python'), outputDir: directory, timeoutMs: 120000};
const oldBudget = process.env.ANALYSIS_MAX_NEW_CHUNKS;
process.env.ANALYSIS_MAX_NEW_CHUNKS = '1';
try {
  await assert.rejects(analyze(request, options), error => error instanceof AnalysisCheckpointed && error.completedSourceSeconds === 60);
  const checkpoint = await readFile(checkpointPath);
  const corrupt = JSON.parse(checkpoint.toString('utf8')) as {payload: {samples: {time: number}[]}};
  corrupt.payload.samples[0]!.time = 999;
  await writeFile(checkpointPath, JSON.stringify(corrupt));
  await assert.rejects(analyze(request, options), /Checkpoint identity\/checksum changed/);
  await writeFile(checkpointPath, checkpoint);
  await assert.rejects(analyze(request, options), error => error instanceof AnalysisCheckpointed && error.completedSourceSeconds === 120);
  const {result, path} = await analyze(request, options);
  assert.equal(result.shots.length, 2);
  assert(Math.abs(result.shots[1]!.start - 60) < .11);
  assert.equal(result.silences.length, 1);
  assert(Math.abs(result.silences[0]!.start - 59.5) < .12);
  assert(Math.abs(result.silences[0]!.end - 60.5) < .12);
  assert.equal(result.metrics.sampleCount, 250);
  assert.equal(result.metrics.samplesWithFaces, 0);
  assert.equal((await analyze(request, options)).reused, true);
  const tailPath = resolve(directory, 'audio-tail.mkv');
  await promisify(execFile)('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-n',
    '-f', 'lavfi', '-i', 'color=red:s=160x90:r=10:d=3', '-f', 'lavfi', '-i',
    'sine=frequency=440:sample_rate=16000:duration=4', '-map', '0:v', '-map', '1:a',
    '-c:v', 'ffv1', '-threads', '2', '-c:a', 'pcm_s16le', tailPath], {maxBuffer: 65536});
  const tailSha = await checksum(tailPath);
  const tail = await analyze({...request, inputId: 'TAIL', jobId: 'analysis-TAIL', inputPath: tailPath,
    inputSha256: tailSha, sourceSha256: tailSha, durationSeconds: 4}, options);
  assert.equal(tail.result.durationSeconds, 4);
  assert.equal(tail.result.media.videoEndSeconds, 3);
  assert.equal(tail.result.metrics.sampleCount, 6);
  assert(tail.result.faceSamples.every(sample => sample.time < 3));
  const report = {passed: true, request, resultPath: path, assertions: ['cut at section boundary', 'silence across boundary',
    'all 250 face samples', 'no faces on solid colours', 'two intentional checkpoint resumptions',
    'corrupted checkpoint rejected', 'validated final result reused', 'audio tail retained without invented video frames'],
    audioTailResultPath: tail.path};
  await publishTranscript(resolve(directory, 'verification.json'), report);
  console.log(JSON.stringify({passed: true, verificationPath: resolve(directory, 'verification.json')}));
} finally {
  if (oldBudget === undefined) delete process.env.ANALYSIS_MAX_NEW_CHUNKS;
  else process.env.ANALYSIS_MAX_NEW_CHUNKS = oldBudget;
}
