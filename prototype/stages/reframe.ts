import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { z } from 'zod';
import { analysisResultSchema } from './analysis-schema.ts';
import { reframeConfigSchema, reframeRequestSchema, validateReframe, type ReframeRequest } from './reframe-schema.ts';
import { checksum } from './transcription-input.ts';
import { publishTranscript } from './transcript-corpus.ts';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const workerPath = resolve(root, 'prototype/stages/reframe.py');
const schemaPath = resolve(root, 'prototype/stages/reframe-schema.ts');
const runFile = promisify(execFile);
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const time = z.number().finite().nonnegative();
const snappingSchema = z.object({inputId: z.string(), sourceSha256: hash, transcriptSha256: hash, analysisSha256: hash,
  readyCount: z.number().int().positive(), reviewCount: z.literal(0), qualityStatus: z.literal('ready'),
  decisions: z.array(z.object({status: z.literal('snapped'), start: time, end: time,
    proposal: z.object({rank: z.number().int().min(1).max(20)}).passthrough()}).passthrough()).min(1).max(20)}).passthrough();
const indexSchema = z.object({schemaVersion: z.literal(1), stage: z.literal('snapping'), completeCorpus: z.boolean(),
  entries: z.array(z.object({inputId: z.string(), path: z.string(), sha256: hash,
    analysisPath: z.string(), analysisSha256: hash, transcriptSha256: hash}).passthrough()).min(1).max(20)}).passthrough();
export async function defaultReframeConfig(python = resolve(root, 'prototype/.venv/bin/python')) {
  const pythonVersion = (await runFile(python, ['--version'], {maxBuffer: 4096})).stdout.trim().replace(/^Python /, '');
  return reframeConfigSchema.parse({workerVersion: 1, workerSha256: await checksum(workerPath), pythonVersion,
    faceMargin: .1, maxPanPerSecond: .2, smoothingSeconds: .4, maxObservationAgeSeconds: .501,
    reacquireObservations: 2, minConfidence: .8});
}
export async function invokeReframe(request: ReframeRequest, python: string): Promise<unknown> {
  return new Promise((accept, reject) => {
    const child = spawn(python, [workerPath], {stdio: ['pipe', 'pipe', 'pipe'], shell: false});
    let output = '', diagnostic = '', bytes = 0;
    const timer = setTimeout(() => child.kill('SIGKILL'), 60_000);
    child.stdout.on('data', (b: Buffer) => {bytes += b.length; if (bytes > 16 * 1024 * 1024) child.kill('SIGKILL'); else output += b.toString('utf8');});
    child.stderr.on('data', (b: Buffer) => {diagnostic = (diagnostic + b.toString('utf8')).slice(-3000);});
    child.on('error', reject); child.stdin.on('error', reject);
    child.on('close', code => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`Reframing worker failed; inspect its input/environment. ${diagnostic}`));
      try {accept(JSON.parse(output) as unknown);} catch {reject(new Error('Reframing worker returned malformed JSON.'));}
    });
    child.stdin.end(JSON.stringify(request));
  });
}
export async function reframe(value: unknown, options: {outputDir: string; python: string;
  worker?: typeof invokeReframe}) {
  const request = reframeRequestSchema.parse(value);
  if (await checksum(workerPath) !== request.config.workerSha256) throw new Error('Reframing worker checksum changed.');
  const schemaSha256 = await checksum(schemaPath);
  const identity = {request, schemaSha256, adapterSha256: await checksum(fileURLToPath(import.meta.url))};
  const key = createHash('sha256').update(JSON.stringify(identity)).digest('hex');
  const path = resolve(options.outputDir, `${request.inputId}-reframe-${key}.json`);
  await mkdir(options.outputDir, {recursive: true, mode: 0o700});
  try {
    const saved = JSON.parse(await readFile(path, 'utf8')) as unknown;
    return {path, sha256: await checksum(path), reused: true, result: validateReframe(saved, request)};
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw new Error('Saved reframing evidence is invalid; it will not be overwritten.');
  }
  const result = validateReframe(await (options.worker ?? invokeReframe)(request, options.python), request);
  await publishTranscript(path, result);
  return {path, sha256: await checksum(path), reused: false, result};
}
export async function reframeIndex(indexPath: string) {
  const index = indexSchema.parse(JSON.parse(await readFile(indexPath, 'utf8')));
  if (new Set(index.entries.map(e => e.inputId)).size !== index.entries.length) throw new Error('Duplicate reframing input IDs.');
  const python = process.env.PYTHON_BIN ?? resolve(root, 'prototype/.venv/bin/python');
  const config = await defaultReframeConfig(python);
  const prepared: ReframeRequest[] = [];
  for (const entry of index.entries) {
    if (await checksum(entry.path) !== entry.sha256 || await checksum(entry.analysisPath) !== entry.analysisSha256) throw new Error('Reframing input artifact checksum changed.');
    const snapped = snappingSchema.parse(JSON.parse(await readFile(entry.path, 'utf8')));
    const analysis = analysisResultSchema.parse(JSON.parse(await readFile(entry.analysisPath, 'utf8')));
    if (snapped.inputId !== entry.inputId || analysis.inputId !== entry.inputId || snapped.analysisSha256 !== entry.analysisSha256
      || snapped.transcriptSha256 !== entry.transcriptSha256 || analysis.transcriptSha256 !== entry.transcriptSha256
      || snapped.sourceSha256 !== analysis.sourceSha256 || snapped.readyCount !== snapped.decisions.length) throw new Error('Reframing source/transcript/clip identities differ.');
    prepared.push(reframeRequestSchema.parse({schemaVersion: 1, stage: 'reframing', inputId: entry.inputId,
      sourceSha256: analysis.sourceSha256, analysisSha256: entry.analysisSha256, snappingSha256: entry.sha256,
      transcriptSha256: entry.transcriptSha256, durationSeconds: analysis.durationSeconds, config, media: analysis.media,
      shots: analysis.shots, faceSamples: analysis.faceSamples,
      clips: snapped.decisions.map(d => ({rank: d.proposal.rank, start: d.start, end: d.end}))}));
  }
  const entries = [];
  for (const request of prepared) {
    const output = await reframe(request, {outputDir: resolve(root, 'prototype/outputs/reframing'), python});
    const seconds: Record<string, number> = {crop: 0, blurred_background: 0, unavailable: 0};
    for (const clip of output.result.clips) for (const segment of clip.segments) seconds[segment.layout]! += segment.end - segment.start;
    process.stderr.write(`${request.inputId}: ${output.reused ? 'reused' : 'saved'} ${output.result.clips.length} reframing plans; ${seconds.crop!.toFixed(1)} crop seconds, ${seconds.blurred_background!.toFixed(1)} fallback seconds.\n`);
    entries.push({inputId: request.inputId, path: output.path, sha256: output.sha256, clips: output.result.clips.length, seconds});
  }
  const result = {schemaVersion: 1, stage: 'reframing', snappingIndexSha256: await checksum(indexPath), completeCorpus: index.completeCorpus, entries};
  const path = resolve(root, 'prototype/outputs/reframing', `corpus-${createHash('sha256').update(JSON.stringify(result)).digest('hex')}.json`);
  await publishTranscript(path, result);
  return {path, videos: entries.length, clips: entries.reduce((n, e) => n + e.clips, 0), completeCorpus: result.completeCorpus};
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [indexPath] = process.argv.slice(2);
    if (!indexPath || process.argv.length !== 3) throw new Error('Expected SNAPPING_INDEX.json.');
    console.log(JSON.stringify(await reframeIndex(resolve(indexPath))));
  } catch (error) {console.error(error instanceof Error ? error.message : 'Reframing failed.'); process.exitCode = 1;}
}
