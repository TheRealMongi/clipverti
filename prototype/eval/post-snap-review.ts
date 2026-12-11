import {createHash} from 'node:crypto';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {publishTranscript} from '../stages/transcript-corpus.ts';

const hash = z.string().regex(/^[a-f0-9]{64}$/);
const time = z.number().finite().nonnegative();
const ref = z.object({path: z.string().min(1), sha256: hash}).strict();
const row = z.tuple([time, time, z.string().min(1), z.string().min(1)]);
export const postSnapVerdictSchema = z.object({inputId: z.string().min(1), rank: z.number().int().min(1).max(10),
  standalone: z.boolean(), setupComplete: z.boolean(), pointComplete: z.boolean(), payoffComplete: z.boolean(),
  hookSupported: z.boolean(), reason: z.string().trim().min(1).max(1500)}).strict();
const payloadSchema = z.object({inputId: z.string(), rank: z.number().int().positive(), requestedStart: time,
  requestedEnd: time, actualStart: time, actualEnd: time, editorReason: z.string(), hookLine: z.string(),
  actualWords: z.array(row).min(1), beforeContext: z.array(row), afterContext: z.array(row)}).strict();
const requestSchema = z.object({schemaVersion: z.literal(1), stage: z.literal('post_snap_semantic_review_request'),
  trialVersion: z.string(), source: ref, snapping: ref, inputId: z.string(), rank: z.number().int().positive(),
  messages: z.array(z.object({role: z.enum(['system', 'user']), content: z.string()}).strict()).length(2),
  responseSchema: z.unknown(), externalSubmissionAuthorized: z.literal(false)}).strict();
const sourceSchema = z.object({inputId: z.string(), sourceSha256: hash, durationSeconds: time,
  segments: z.array(z.object({words: z.array(z.object({text: z.string().min(1), start: time, end: time,
    speaker: z.string().min(1)}).passthrough())}).passthrough())}).passthrough();
const snapSchema = z.object({inputId: z.string(), sourceSha256: hash, transcriptSha256: hash,
  decisions: z.array(z.object({status: z.enum(['snapped', 'needs_review']),
    proposal: z.object({rank: z.number().int().positive(), hookLine: z.string()}).passthrough(),
    start: time.optional(), end: time.optional()}).passthrough())}).passthrough();
const sha = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex');

export function validatePostSnapVerdict(value: unknown, expected: {inputId: string; rank: number}) {
  const verdict = postSnapVerdictSchema.parse(value);
  if (verdict.inputId !== expected.inputId || verdict.rank !== expected.rank) throw new Error('Semantic verdict belongs to a different source or proposal.');
  return {verdict, semanticRecommendation: verdict.standalone && verdict.setupComplete && verdict.pointComplete
    && verdict.payoffComplete && verdict.hookSupported,
    humanApprovalRequired: true as const, originalBenchmarkUnchanged: true as const};
}

/** Check the full actual excerpt and its context against immutable stage artifacts. No network. */
export async function checkPostSnapRequest(path: string) {
  const bytes = await readFile(path);
  const request = requestSchema.parse(JSON.parse(bytes.toString('utf8')));
  const [sourceBytes, snapBytes] = await Promise.all([readFile(request.source.path), readFile(request.snapping.path)]);
  if (sha(sourceBytes) !== request.source.sha256 || sha(snapBytes) !== request.snapping.sha256) throw new Error('Semantic request source or snapping checksum differs.');
  const source = sourceSchema.parse(JSON.parse(sourceBytes.toString('utf8')));
  const snap = snapSchema.parse(JSON.parse(snapBytes.toString('utf8')));
  if (request.messages[0]!.role !== 'system' || request.messages[1]!.role !== 'user') throw new Error('Semantic request message roles differ.');
  const payload = payloadSchema.parse(JSON.parse(request.messages[1]!.content));
  const cut = snap.decisions.find(c => c.proposal.rank === request.rank);
  if (source.inputId !== request.inputId || snap.inputId !== request.inputId || payload.inputId !== request.inputId
    || payload.rank !== request.rank || source.sourceSha256 !== snap.sourceSha256 || snap.transcriptSha256 !== request.source.sha256
    || cut?.status !== 'snapped' || cut.start === undefined || cut.end === undefined
    || cut.start !== payload.actualStart || cut.end !== payload.actualEnd || cut.proposal.hookLine !== payload.hookLine
    || payload.requestedEnd - payload.requestedStart < 20 || payload.requestedEnd - payload.requestedStart > 90
    || cut.end - cut.start < 20 || cut.end - cut.start > 90 || cut.end > source.durationSeconds
    || cut.start > payload.requestedStart || cut.end < payload.requestedEnd) throw new Error('Semantic request does not describe the exact context-preserving snapped cut.');
  const words = source.segments.flatMap(s => s.words);
  if (words.some(w => w.end <= w.start || w.end > source.durationSeconds)) throw new Error('Semantic source word timing is invalid.');
  const rows = (start: number, end: number) => words.filter(w => w.end > start && w.start < end)
    .map(w => [w.start, w.end, w.speaker, w.text]);
  for (const [actual, expected] of [[payload.actualWords, rows(cut.start, cut.end)],
    [payload.beforeContext, rows(Math.max(0, cut.start - 20), cut.start)],
    [payload.afterContext, rows(cut.end, Math.min(source.durationSeconds, cut.end + 20))]]) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error('Semantic request omits, changes or imports words from outside the exact excerpt/context.');
  }
  return {request, payload, requestSha256: sha(bytes)};
}

/** Imports are advisory file assessments; this does not claim a provider was called. */
export async function importPostSnapVerdict(requestPath: string, verdictPath: string, outputDir: string) {
  const checked = await checkPostSnapRequest(requestPath);
  const responseBytes = await readFile(verdictPath);
  const assessment = validatePostSnapVerdict(JSON.parse(responseBytes.toString('utf8')), checked.request);
  const result = {schemaVersion: 1, stage: 'post_snap_semantic_assessment', assessmentOrigin: 'imported_file',
    providerCallVerified: false, request: {path: resolve(requestPath), sha256: checked.requestSha256},
    response: {path: resolve(verdictPath), sha256: sha(responseBytes)}, ...assessment};
  await mkdir(outputDir, {recursive: true, mode: 0o700});
  const path = resolve(outputDir, `semantic-assessment-${sha(JSON.stringify(result))}.json`);
  await publishTranscript(path, result); return {path, semanticRecommendation: result.semanticRecommendation};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [mode, requestPath, verdictPath, outputDir] = process.argv.slice(2);
    if (mode === '--check-request' && requestPath && process.argv.length === 4) {
      const checked = await checkPostSnapRequest(resolve(requestPath));
      console.log(JSON.stringify({inputId: checked.request.inputId, rank: checked.request.rank,
        requestSha256: checked.requestSha256, actualWords: checked.payload.actualWords.length, externalRequestsSent: 0}));
    } else if (mode === '--import' && requestPath && verdictPath && outputDir && process.argv.length === 6) {
      console.log(JSON.stringify(await importPostSnapVerdict(resolve(requestPath), resolve(verdictPath), resolve(outputDir))));
    } else throw new Error('Expected --check-request REQUEST.json or --import REQUEST.json VERDICT.json OUTPUT_DIRECTORY.');
  } catch (e) {console.error(e instanceof Error ? e.message : 'Semantic review validation failed.'); process.exitCode = 1;}
}
