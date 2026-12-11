import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {mkdir, readFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {transcriptSchema, wordSchema} from '../stages/transcript-schema.ts';
import {analysisResultSchema} from '../stages/analysis-schema.ts';
import {checksum, manifestSchema} from '../stages/transcription-input.ts';
import {publishTranscript} from '../stages/transcript-corpus.ts';
import {defaultReframeConfig, reframe} from '../stages/reframe.ts';
import {reframeRequestSchema} from '../stages/reframe-schema.ts';
import {defaultRenderConfig} from '../stages/render.ts';
import {isSentenceEnd} from '../stages/snap-cuts.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const hash = z.string().regex(/^[a-f0-9]{64}$/), time = z.number().finite().nonnegative();
const ref = z.object({path: z.string().min(1), sha256: hash}).strict();
const range = z.object({start: time, end: time, firstWordIndex: z.number().int().nonnegative(), lastWordIndex: z.number().int().nonnegative()}).strict();
export const editorialPlanSchema = z.object({schemaVersion: z.literal(1), stage: z.literal('owner_authorized_multipart_edit'),
  inputId: z.literal('LOCAL-05'), originalRank: z.literal(1), transcript: ref, analysis: ref,
  approval: z.object({answer: z.literal('yes'), scope: z.literal('prepare_for_owner_review'), question: z.string().min(1), receivedAt: z.string().datetime({offset: true})}).strict(),
  parts: z.array(range).length(2),
  editorialReview: z.object({keptClauseFirstWord: z.number().int().nonnegative(), keptClauseLastWord: z.number().int().nonnegative(),
    keptClauseText: z.string().min(1), omittedQualifierFirstWord: z.number().int().nonnegative(), omittedQualifierLastWord: z.number().int().nonnegative(),
    omittedQualifierText: z.string().min(1), internalJoinReason: z.string().min(1), completeOuterEndingReason: z.string().min(1)}).strict(),
  outputDir: z.string().min(1)}).strict();
type Range = z.infer<typeof range>;
type Word = z.infer<typeof wordSchema>;
const digest = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const read = async (path: string): Promise<unknown> => JSON.parse(await readFile(path, 'utf8')) as unknown;

/** A word-safe gap, narrowed by the same shot-change guard as ordinary snapping. */
export function editorialIntervals(part: Range, words: Word[], cuts: number[]) {
  const a = words[part.firstWordIndex], b = words[part.lastWordIndex];
  if (!a || !b || part.firstWordIndex > part.lastWordIndex || a.start !== part.start || b.end !== part.end
    || words.some(w => w.start === null || w.end === null || w.speaker === null)) throw new Error('Editorial part differs from reviewed words.');
  const previous = words.slice(0, part.firstWordIndex).reduce((v, w) => Math.max(v, w.end!), 0);
  const following = words.slice(part.lastWordIndex + 1).reduce((v, w) => Math.min(v, w.start!), Infinity);
  function gap(min: number, max: number, target: number) {
    for (const cut of cuts) {
      const d = Math.abs(cut - target);
      if (d < 1e-9) {min = target; max = target; break;}
      if (d < .12 - 1e-9) throw new Error('Editorial boundary needs shot-change review.');
      if (cut < target) min = Math.max(min, cut + .12);
      else max = Math.min(max, cut - .12);
    }
    if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) throw new Error('No safe editorial word gap.');
    return {min, max};
  }
  return {...part, startInterval: gap(previous, part.start, part.start), endInterval: gap(part.end, following, part.end)};
}

async function runWorker(path: string, python: string) {
  return new Promise<unknown>((accept, reject) => {
    const child = spawn('nice', ['-n', '10', python, resolve(root, 'prototype/eval/multipart_render.py'), path], {stdio: ['ignore', 'pipe', 'pipe']});
    let out = '', err = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), 20 * 60_000);
    child.stdout.on('data', (chunk: Buffer) => {out += chunk.toString(); if (out.length > 32 * 1024 * 1024) child.kill('SIGKILL');});
    child.stderr.on('data', (chunk: Buffer) => {process.stderr.write(chunk); err = (err + chunk.toString()).slice(-3000);});
    child.on('error', reject);
    child.on('close', code => {clearTimeout(timer); if (code !== 0) return reject(new Error(`Multipart render failed: ${err}`));
      try {accept(JSON.parse(out) as unknown);} catch {reject(new Error('Malformed multipart worker result.'));}});
  });
}

export async function prepareAndRender(value: unknown, mode: 'prepare' | 'run') {
  const plan = editorialPlanSchema.parse(value);
  for (const r of [plan.transcript, plan.analysis]) if (await checksum(r.path) !== r.sha256) throw new Error('Editorial source reference changed.');
  const transcript = transcriptSchema.parse(await read(plan.transcript.path)), analysis = analysisResultSchema.parse(await read(plan.analysis.path));
  if (transcript.inputId !== plan.inputId || analysis.inputId !== plan.inputId || analysis.transcriptSha256 !== plan.transcript.sha256
    || analysis.sourceSha256 !== transcript.sourceSha256) throw new Error('Editorial transcript/analysis source differs.');
  const words = transcript.segments.flatMap(s => s.words), first = plan.parts[0]!, last = plan.parts.at(-1)!;
  if (!isSentenceEnd(words[first.firstWordIndex - 1]?.text ?? '') || plan.parts.some((p, i) => p.end <= p.start || (i > 0 && p.start <= plan.parts[i - 1]!.end)))
    throw new Error('Incomplete opening or unordered editorial ranges.');
  const total = plan.parts.reduce((v, p) => v + p.end - p.start, 0);
  if (total < 20 || total > 90) throw new Error('Joined proposal outside unchanged 20–90 seconds.');
  const review = plan.editorialReview;
  const text = (a: number, b: number) => words.slice(a, b + 1).map(w => w.text).join(' ');
  if (review.keptClauseLastWord !== last.lastWordIndex || review.omittedQualifierFirstWord !== last.lastWordIndex + 1
    || review.keptClauseFirstWord > review.keptClauseLastWord || review.omittedQualifierLastWord < review.omittedQualifierFirstWord
    || text(review.keptClauseFirstWord, review.keptClauseLastWord) !== review.keptClauseText
    || text(review.omittedQualifierFirstWord, review.omittedQualifierLastWord) !== review.omittedQualifierText
    || !isSentenceEnd(words[review.keptClauseFirstWord - 1]?.text ?? '') || !isSentenceEnd(words[review.omittedQualifierLastWord]!.text))
    throw new Error('Reviewed complete clause/omitted qualifier differs from source.');
  const parts = plan.parts.map(p => editorialIntervals(p, words, analysis.shots.slice(1).map(s => s.start)));
  const manifest = manifestSchema.parse(await read(resolve(root, 'prototype/corpus-manifest.json')));
  const source = manifest.files.find(f => f.id === plan.inputId && f.duration_eligible);
  if (!source || !manifest.permission_record || source.sha256 !== transcript.sourceSha256) throw new Error('Missing approved editorial source.');
  const sourcePath = resolve(root, source.working_copy?.path ?? source.path), sourceSha256 = source.working_copy?.sha256 ?? source.sha256;
  if (await checksum(sourcePath) !== sourceSha256) throw new Error('Editorial media checksum changed.');
  const python = resolve(root, 'prototype/.venv/bin/python'), folder = resolve(plan.outputDir);
  await mkdir(folder, {recursive: true, mode: 0o700});
  const planPath = resolve(folder, `approved-editorial-plan-${digest(plan)}.json`); await publishTranscript(planPath, plan);
  // Context windows may exceed internal part lengths; final output uses only its verified frame specs.
  const contexts = parts.map((p, i) => {
    const start = Math.max(0, p.startInterval.min - .001), end = Math.min(transcript.durationSeconds, Math.max(p.endInterval.max + .001, start + 20.1));
    return {rank: i + 1, start, end};
  });
  const contextRequest = reframeRequestSchema.parse({schemaVersion: 1, stage: 'reframing', inputId: plan.inputId,
    sourceSha256: transcript.sourceSha256, analysisSha256: plan.analysis.sha256, transcriptSha256: plan.transcript.sha256,
    snappingSha256: await checksum(planPath), durationSeconds: transcript.durationSeconds, config: await defaultReframeConfig(python),
    media: analysis.media, shots: analysis.shots, faceSamples: analysis.faceSamples, clips: contexts});
  const reframed = await reframe(contextRequest, {outputDir: folder, python});
  const request = {schemaVersion: 1, stage: 'owner_authorized_multipart_render', orchestratorSha256: await checksum(fileURLToPath(import.meta.url)), inputId: plan.inputId, originalRank: plan.originalRank,
    approval: plan.approval, editorialReview: plan.editorialReview, approvedPlan: {path: planPath, sha256: await checksum(planPath)},
    sourcePath, sourceSha256, transcript: plan.transcript, analysis: plan.analysis,
    reframing: {path: reframed.path, sha256: reframed.sha256}, parts, config: defaultRenderConfig, outputDir: folder};
  const path = resolve(folder, `multipart-request-${digest(request)}.json`); await publishTranscript(path, request);
  if (mode === 'prepare') return {path, proposedJoinedSeconds: total, mode};
  const result = z.object({path: z.string(), receiptPath: z.string(), sha256: hash, reused: z.boolean()}).strict().parse(await runWorker(path, python));
  if (await checksum(result.path) !== result.sha256) throw new Error('Joined media changed before publication.');
  const saved = {schemaVersion: 1, stage: 'owner_multipart_recovery', inputId: plan.inputId, originalRank: plan.originalRank,
    request: {path, sha256: await checksum(path)}, ...result, receiptSha256: await checksum(result.receiptPath),
    scope: 'Owner-authorized edited development cohort; follow-up viewing required. Original benchmark unchanged.'};
  const output = resolve(folder, `multipart-result-${digest(saved)}.json`); await publishTranscript(output, saved);
  return {resultPath: output, ...result};
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [mode, path] = process.argv.slice(2);
    if (!path || !['--prepare', '--run'].includes(mode ?? '') || process.argv.length !== 4) throw new Error('Expected --prepare|--run APPROVED_PLAN.json.');
    console.log(JSON.stringify(await prepareAndRender(await read(resolve(path)), mode === '--run' ? 'run' : 'prepare')));
  } catch (e) {console.error(e instanceof Error ? e.message : 'Editorial multipart work failed.'); process.exitCode = 1;}
}
