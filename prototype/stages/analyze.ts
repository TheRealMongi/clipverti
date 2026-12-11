import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { z } from 'zod';
import { analysisConfigSchema, analysisRequestSchema, validateAnalysis, type AnalysisRequest, type AnalysisResult } from './analysis-schema.ts';
import { checksum, manifestSchema } from './transcription-input.ts';
import { transcriptSchema } from './transcript-schema.ts';
import { publishTranscript } from './transcript-corpus.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const digest = (text: string) => createHash('sha256').update(text).digest('hex');
const runFile = promisify(execFile);
const workerPath = (version: 3 | 4) => resolve(root, 'prototype/stages', version === 3 ? 'analysis-worker-v3.py' : 'analyze.py');
export class AnalysisCheckpointed extends Error {
  readonly completedSourceSeconds: number;
  constructor(completedSourceSeconds: number) {
    super('Analysis checkpoint saved.');
    this.completedSourceSeconds = completedSourceSeconds;
  }
}
export const corpusIndexSchema = z.object({schemaVersion: z.literal(1), stage: z.literal('transcription'),
  entries: z.array(z.object({inputId: z.string(), sourceSha256: z.string().regex(/^[a-f0-9]{64}$/),
    path: z.string(), sha256: z.string().regex(/^[a-f0-9]{64}$/)}).passthrough()).min(1),
}).strict().superRefine((value, ctx) => {
  if (new Set(value.entries.map(entry => entry.inputId)).size !== value.entries.length) {
    ctx.addIssue({code: 'custom', message: 'Duplicate corpus input IDs.'});
  }
});

export async function invokeAnalysis(request: AnalysisRequest, python: string, timeoutMs: number): Promise<unknown> {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) throw new Error('Choose a positive analysis timeout.');
  return new Promise((accept, reject) => {
    const child = spawn(python, [workerPath(request.config.workerVersion)], {shell: false, detached: true,
      stdio: ['pipe', 'pipe', 'pipe'], env: {...process.env, PYTHONUNBUFFERED: '1', OMP_NUM_THREADS: '2', OPENBLAS_NUM_THREADS: '2',
        ANALYSIS_CHECKPOINT_DIR: resolve(root, 'prototype/outputs/analysis-checkpoints')}});
    let bytes = 0, tail = '', progress = '', failure: Error | undefined;
    const chunks: Buffer[] = [];
    let forceTimer: ReturnType<typeof setTimeout> | undefined;
    const signal = (name: NodeJS.Signals) => {
      if (child.pid) {try { process.kill(-child.pid, name); } catch { /* The child may have exited between events. */ }}
    };
    const stop = (message: string) => {
      failure ??= new Error(message); signal('SIGTERM');
      forceTimer ??= setTimeout(() => signal('SIGKILL'), 5000);
    };
    const timer = setTimeout(() => stop('Analysis timed out. Inspect the saved log before retrying.'), timeoutMs);
    child.stdout.on('data', (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes > 64 * 1024 * 1024) {stop('Analysis result exceeds 64 MB.'); return;}
      if (!failure) chunks.push(chunk);
    });
    child.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8'); tail = (tail + text).slice(-65536);
      const lines = (progress + text).split('\n'); progress = (lines.pop() ?? '').slice(-1024);
      for (const line of lines) if (/^ANALYSIS_PROGRESS:[0-9.]+\/[0-9.]+ source seconds$/.test(line)) {
        process.stderr.write(`${request.inputId}: ${line.replace('ANALYSIS_PROGRESS:', '')}\n`);
      }
    });
    child.once('error', () => {failure = new Error('Could not launch analysis Python. Check the pinned analysis environment.');});
    child.stdin.on('error', () => stop('Could not deliver the analysis request to Python.'));
    child.once('close', code => {
      clearTimeout(timer); if (forceTimer) clearTimeout(forceTimer);
      if (failure) return reject(failure);
      if (code === 75) {
        const stamp = /ANALYSIS_CHECKPOINT:([0-9.]+)\//.exec(tail)?.[1];
        if (stamp) return reject(new AnalysisCheckpointed(Number(stamp)));
      }
      if (code !== 0) return reject(new Error(`Analysis failed: ${tail.trim().slice(-3000) || 'check the worker runtime.'}`));
      try {accept(JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(Buffer.concat(chunks))) as unknown);}
      catch {reject(new Error('Analysis worker returned malformed UTF-8 JSON.'));}
    });
    child.stdin.end(JSON.stringify(request));
  });
}

export async function analyze(value: unknown, options: {python: string; outputDir: string; timeoutMs: number;
  worker?: (request: AnalysisRequest, python: string, timeoutMs: number) => Promise<unknown>}) {
  const request = analysisRequestSchema.parse(value);
  const media = await stat(request.inputPath);
  if (!media.isFile() || media.size > 5_000_000_000) throw new Error('Choose a valid analysis input smaller than 5 GB.');
  if (await checksum(request.inputPath) !== request.inputSha256) throw new Error('Analysis source changed.');
  if (await checksum(request.config.modelPath) !== request.config.modelSha256) throw new Error('Analysis face model changed.');
  if (await checksum(workerPath(request.config.workerVersion)) !== request.config.workerSha256) throw new Error('Analysis worker changed.');
  const path = resolve(options.outputDir, `${request.inputId}-analysis-${digest(JSON.stringify(request))}.json`);
  await mkdir(options.outputDir, {recursive: true, mode: 0o700});
  try {
    const bytes = await readFile(path);
    if (bytes.length > 64 * 1024 * 1024) throw new Error('Saved analysis exceeds 64 MB.');
    return {path, result: validateAnalysis(JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes)), request), reused: true};
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw new Error('Saved analysis is invalid; it will not be overwritten.');
  }
  const result = validateAnalysis(await (options.worker ?? invokeAnalysis)(request, options.python, options.timeoutMs), request);
  await publishTranscript(path, result);
  return {path, result, reused: false};
}

export async function defaultAnalysisConfig(version: 3 | 4 = 4) {
  const ffmpegVersion = (await runFile('ffmpeg', ['-version'], {maxBuffer: 65536})).stdout.split('\n')[0]!;
  return analysisConfigSchema.parse({workerVersion: version, chunkSeconds: 60, modelPath: resolve(root, 'prototype/.model-cache/analysis/face_detection_yunet_2023mar.onnx'),
    modelSha256: '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4',
    workerSha256: await checksum(workerPath(version)), ffmpegVersion,
    opencvVersion: '4.13.0', numpyVersion: '2.2.6', maxDimension: 640, faceSampleFps: 2,
    shotThreshold: 10, silenceNoiseDb: -35, silenceMinSeconds: .35, faceScoreThreshold: .8,
    faceNmsThreshold: .3, maxFaces: 20, threads: 2});
}

export async function analyzeCorpus(indexPath: string, selectedId?: string) {
  const manifest = manifestSchema.parse(JSON.parse(await readFile(resolve(root, 'prototype/corpus-manifest.json'), 'utf8')));
  const index = corpusIndexSchema.parse(JSON.parse(await readFile(indexPath, 'utf8')));
  const permissionPath = resolve(root, 'prototype', manifest.permission_record.split('#')[0]!);
  if (!(await stat(permissionPath)).isFile()) throw new Error('Corpus permission record is missing.');
  const eligible = manifest.files.filter(file => file.duration_eligible);
  if (index.entries.length !== eligible.length || eligible.some(file => !index.entries.some(e => e.inputId === file.id))) {
    throw new Error('Analysis corpus does not match all eligible permitted inputs.');
  }
  if (selectedId && !eligible.some(file => file.id === selectedId)) throw new Error('Unknown analysis input ID.');
  const config = await defaultAnalysisConfig(), legacyConfig = await defaultAnalysisConfig(3), prepared: AnalysisRequest[] = [];
  // Validate every selected identity before invoking a worker; failures cannot create a partial corpus index.
  for (const file of eligible.filter(file => !selectedId || file.id === selectedId)) {
    process.stderr.write(`${file.id}: checking source and saved transcript identity.\n`);
    const entry = index.entries.find(e => e.inputId === file.id)!;
    if (entry.sourceSha256 !== file.sha256 || await checksum(file.path) !== file.sha256
      || await checksum(entry.path) !== entry.sha256) throw new Error('Analysis corpus source or transcript evidence changed.');
    const transcript = transcriptSchema.parse(JSON.parse(await readFile(entry.path, 'utf8')));
    if (transcript.inputId !== file.id || transcript.sourceSha256 !== file.sha256) throw new Error('Transcript belongs to a different source.');
    const inputPath = file.working_copy ? resolve(root, file.working_copy.path) : file.path;
    const inputSha256 = file.working_copy?.sha256 ?? file.sha256;
    if (!('provider' in transcript.config) && transcript.inputSha256 !== inputSha256) {
      throw new Error('Local transcript processing input differs from analysis input.');
    }
    const request = analysisRequestSchema.parse({schemaVersion: 1, stage: 'analysis', jobId: `analysis-${file.id}`, inputId: file.id,
      inputPath, inputSha256, sourceSha256: file.sha256, transcriptSha256: entry.sha256,
      durationSeconds: transcript.durationSeconds, config});
    const legacy = analysisRequestSchema.parse({...request, config: legacyConfig});
    const legacyPath = resolve(root, 'prototype/outputs/transcripts', `${file.id}-analysis-${digest(JSON.stringify(legacy))}.json`);
    try {
      validateAnalysis(JSON.parse(await readFile(legacyPath, 'utf8')), legacy);
      prepared.push(legacy);
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
        throw new Error('Existing versioned analysis evidence is invalid; it will not be bypassed.');
      }
      prepared.push(request);
    }
  }
  const entries: {inputId: string; transcriptSha256: string; path: string; sha256: string; metrics: AnalysisResult['metrics']}[] = [];
  for (const request of prepared) {
    process.stderr.write(`${request.inputId}: checking saved analysis before decoding.\n`);
    let result;
    try {
      result = await analyze(request, {python: process.env.PYTHON_BIN ?? resolve(root, 'prototype/.venv/bin/python'),
        outputDir: resolve(root, 'prototype/outputs/transcripts'), timeoutMs: 7_200_000});
    } catch (error) {
      if (error instanceof AnalysisCheckpointed) return {status: 'checkpointed', inputId: request.inputId,
        completedSourceSeconds: error.completedSourceSeconds, durationSeconds: request.durationSeconds,
        note: 'Rerun the same command to resume verified checkpoints; no complete corpus index published yet.'};
      throw error;
    }
    entries.push({inputId: request.inputId, transcriptSha256: request.transcriptSha256,
      path: result.path, sha256: await checksum(result.path), metrics: result.result.metrics});
    process.stderr.write(`${request.inputId}: ${result.reused ? 'reused saved analysis' : 'analysis saved'}; ${result.result.shots.length} shots, ${result.result.silences.length} silences, ${result.result.metrics.samplesWithFaces}/${result.result.metrics.sampleCount} face-positive samples.\n`);
  }
  const result = {schemaVersion: 1, stage: 'analysis', transcriptIndexSha256: await checksum(indexPath), completeCorpus: !selectedId, entries};
  const path = resolve(root, 'prototype/outputs/transcripts', `analysis-corpus-${digest(JSON.stringify(result))}.json`);
  await publishTranscript(path, result);
  return {indexPath: path, videos: entries.length, completeCorpus: !selectedId};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [mode, path, selected] = process.argv.slice(2);
    if (mode !== '--corpus-index' || !path || process.argv.length > 5) throw new Error('Expected --corpus-index TRANSCRIPT_INDEX.json [INPUT_ID].');
    console.log(JSON.stringify(await analyzeCorpus(resolve(path), selected)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Analysis failed. Inspect the stage evidence before retrying.');
    process.exitCode = 1;
  }
}
