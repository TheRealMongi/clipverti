import { spawn, execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { copyFile, link, mkdir, readFile, readdir, stat, unlink } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { z } from 'zod';
import { analysisResultSchema } from './analysis-schema.ts';
import { reframeRequestSchema, reframeResultSchema, validateReframe, type ReframeRequest } from './reframe-schema.ts';
import { checksum, manifestSchema } from './transcription-input.ts';
import { publishTranscript } from './transcript-corpus.ts';
import {cachedFramePlan} from './frame-plan-cache.ts';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const worker = resolve(root, 'prototype/stages/render.py');
const framePlanner = resolve(root, 'prototype/stages/render-frames.py');
const time = z.number().finite().nonnegative();
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const digest = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const json = async (path: string): Promise<unknown> => JSON.parse(await readFile(path, 'utf8')) as unknown;
const interval = z.object({min: time, max: time}).passthrough();
const cutSchema = z.object({status: z.literal('snapped'), start: time, end: time,
  proposal: z.object({rank: z.number().int().positive()}).passthrough(),
  startBoundary: z.object({allowedInterval: interval}).passthrough(),
  endBoundary: z.object({allowedInterval: interval}).passthrough()}).passthrough();
const snapSchema = z.object({inputId: z.string(), sourceSha256: hash, transcriptSha256: hash, analysisSha256: hash,
  qualityStatus: z.literal('ready'), reviewCount: z.literal(0), readyCount: z.number().int().positive(),
  decisions: z.array(cutSchema).min(1).max(20)}).passthrough();
const snapIndexSchema = z.object({stage: z.literal('snapping'), completeCorpus: z.boolean(), entries: z.array(z.object({
  inputId: z.string(), path: z.string(), sha256: hash, analysisPath: z.string(), analysisSha256: hash,
  transcriptSha256: hash}).passthrough()).min(1)}).passthrough();
const reframeIndexSchema = z.object({stage: z.literal('reframing'), snappingIndexSha256: hash,
  completeCorpus: z.boolean(), entries: z.array(z.object({inputId: z.string(), path: z.string(), sha256: hash}).passthrough()).min(1)}).passthrough();
export const renderConfigSchema = z.object({width: z.number().int().min(90).max(1080), height: z.number().int().min(160).max(1920),
  crf: z.literal(20), preset: z.literal('fast')}).strict().refine(v => v.width * 16 === v.height * 9 && v.width % 2 === 0 && v.height % 2 === 0, 'Output must have even 9:16 dimensions.');
export const defaultRenderConfig = renderConfigSchema.parse({width: 720, height: 1280, crf: 20, preset: 'fast'});
export const frameSpecSchema = z.object({rank: z.number().int().positive(), sourceStart: time, sourceEnd: time,
  frameTimes: z.array(time).min(1), endBoundaryFrame: time, sourceFirstFrame: z.number().int().nonnegative(),
  sourceEndFrameExclusive: z.number().int().positive()}).strict();
export type FrameSpec = z.infer<typeof frameSpecSchema>;
const frameReviewSchema = z.object({rank: z.number().int().min(1).max(20),
  reason: z.enum(['no_source_frame_in_safe_interval', 'quantized_duration_outside_limits', 'unavailable_video', 'untimed_source_tail'])}).strict();
const preparedSchema = z.object({clips: z.array(frameSpecSchema), reviews: z.array(frameReviewSchema), width: z.number().int().positive(),
  height: z.number().int().positive(), sourceFrameCount: z.number().int().positive(), sourceOriginSeconds: time,
  timestampedSourceFrameCount: z.number().int().positive().optional(), excludedUntimedTailFrames: z.number().int().nonnegative().default(0)}).strict();
const metadataSchema = z.object({width: z.number().int(), height: z.number().int(), videoCodec: z.literal('h264'),
  audioCodec: z.literal('aac').nullable(), frameCount: z.number().int().positive(), videoDuration: time,
  audioDuration: time.nullable(), firstFrame: time, lastFrame: time, fullDecode: z.literal(true)}).strict();
const outputSchema = z.object({metadata: metadataSchema, sha256: hash, frameScheduleSha256: hash,
  layoutFrames: z.object({crop: z.number().int().nonnegative(), blurred_background: z.number().int().nonnegative()}).strict(),
  metrics: z.object({elapsedSeconds: time, cpuSeconds: time, gpuSeconds: z.literal(0), billedUSD: z.literal(0)}).strict()}).strict();
const receiptSchema = z.object({identity: z.unknown(), output: outputSchema,
  reuseSource: z.object({receiptPath: z.string(), receiptSha256: hash, adapterSha256: hash,
    verificationSeconds: time}).strict().optional()}).strict();
function encoderIdentity(value: unknown) {
  const {adapterSha256, ...rest} = z.record(z.string(), z.unknown()).parse(value);
  hash.parse(adapterSha256);
  return rest;
}
export function renderingReframeRequest(config: ReframeRequest['config'],
  analysis: Pick<ReframeRequest, 'sourceSha256' | 'durationSeconds' | 'media' | 'shots' | 'faceSamples'>,
  refs: Pick<ReframeRequest, 'inputId' | 'analysisSha256' | 'snappingSha256' | 'transcriptSha256'>,
  clips: ReframeRequest['clips']) {
  return reframeRequestSchema.parse({schemaVersion: 1, stage: 'reframing',
    inputId: refs.inputId, sourceSha256: analysis.sourceSha256, analysisSha256: refs.analysisSha256,
    snappingSha256: refs.snappingSha256, transcriptSha256: refs.transcriptSha256,
    durationSeconds: analysis.durationSeconds, config, media: analysis.media,
    shots: analysis.shots, faceSamples: analysis.faceSamples, clips});
}
async function invokeMediaWorker(value: unknown, python: string, scriptPath: string): Promise<unknown> {
  return new Promise((accept, reject) => {
    const child = spawn(python, [scriptPath], {stdio: ['pipe', 'pipe', 'pipe'], shell: false});
    let out = '', err = '', bytes = 0;
    const timer = setTimeout(() => child.kill('SIGKILL'), 20 * 60_000);
    child.stdout.on('data', (b: Buffer) => {bytes += b.length; if (bytes > 32 * 1024 * 1024) child.kill('SIGKILL'); else out += b.toString('utf8');});
    child.stderr.on('data', (b: Buffer) => {err = (err + b.toString('utf8')).slice(-3000);});
    child.on('error', reject); child.stdin.on('error', reject);
    child.on('close', code => {clearTimeout(timer); if (code !== 0) return reject(new Error(`Rendering failed; inspect the input or partial output. ${err}`));
      try {accept(JSON.parse(out) as unknown);} catch {reject(new Error('Rendering worker returned malformed JSON.'));}});
    child.stdin.end(JSON.stringify(value));
  });
}
export async function invokeRender(value: unknown, python = resolve(root, 'prototype/.venv/bin/python')): Promise<unknown> {
  return invokeMediaWorker(value, python, worker);
}
export async function invokeFramePlanner(value: unknown, python = resolve(root, 'prototype/.venv/bin/python')): Promise<unknown> {
  return invokeMediaWorker(value, python, framePlanner);
}
export function validateFrames(value: unknown, cuts: z.infer<typeof cutSchema>[]): FrameSpec[] {
  const specs = z.array(frameSpecSchema).parse(value);
  if (specs.length !== cuts.length) throw new Error('Render frame plans do not cover all cuts.');
  for (const [i, s] of specs.entries()) {
    const c = cuts[i]!;
    const inside = (t: number, bound: z.infer<typeof interval>) => t >= bound.min - 1e-7 && t <= bound.max + 1e-7;
    if (s.rank !== c.proposal.rank || !inside(s.sourceStart, c.startBoundary.allowedInterval)
      || !inside(s.sourceEnd, c.endBoundary.allowedInterval) || s.sourceEnd - s.sourceStart < 20 - 1e-7
      || s.sourceEnd - s.sourceStart > 90 + 1e-7 || s.sourceStart !== s.frameTimes[0]
      || s.sourceEnd !== s.endBoundaryFrame || s.sourceEndFrameExclusive - s.sourceFirstFrame !== s.frameTimes.length
      || s.frameTimes.at(-1)! >= s.sourceEnd || s.frameTimes.some((t, j) => j > 0 && t <= s.frameTimes[j - 1]!)) {
      throw new Error('Frame quantization crosses a safe boundary or has an invalid timeline.');
    }
  }
  return specs;
}
export function validateFrameOutcomes(value: unknown, cuts: z.infer<typeof cutSchema>[]) {
  const prepared = preparedSchema.parse(value);
  const timedCount=prepared.timestampedSourceFrameCount??prepared.sourceFrameCount;
  if(timedCount+prepared.excludedUntimedTailFrames!==prepared.sourceFrameCount
    ||prepared.clips.some(c=>c.sourceEndFrameExclusive>=timedCount)) throw new Error('Frame plan uses unavailable source frames or inconsistent tail counts.');
  const reviewedRanks = new Set(prepared.reviews.map(r => r.rank));
  if (reviewedRanks.size !== prepared.reviews.length || prepared.clips.length + prepared.reviews.length !== cuts.length
    || prepared.reviews.some(r => !cuts.some(c => c.proposal.rank === r.rank))) throw new Error('Frame planning omitted or duplicated a candidate.');
  const specs = validateFrames(prepared.clips, cuts.filter(c => !reviewedRanks.has(c.proposal.rank)));
  return {...prepared, clips: specs};
}
function validateOutput(value: unknown, spec: FrameSpec, config: z.infer<typeof renderConfigSchema>, audio: boolean) {
  const output = outputSchema.parse(value), m = output.metadata, duration = spec.sourceEnd - spec.sourceStart;
  if (m.width !== config.width || m.height !== config.height || m.frameCount !== spec.frameTimes.length
    || output.layoutFrames.crop + output.layoutFrames.blurred_background !== m.frameCount
    || (m.audioCodec !== null) !== audio || m.firstFrame !== 0 || Math.abs(m.lastFrame - (spec.frameTimes.at(-1)! - spec.sourceStart)) > 2e-6
    || Math.abs(m.videoDuration - duration) > .002 || (audio && (m.audioDuration === null || Math.abs(m.audioDuration - duration) > .025))) throw new Error('Rendered media does not match its frame plan.');
  return output;
}
export async function renderClip(options: {sourcePath: string; sourceSha256: string; planSha256: string; snappingSha256: string;
  inputId: string; clip: z.infer<typeof reframeResultSchema>['clips'][number]; spec: FrameSpec;
  media: z.infer<typeof reframeResultSchema>['media']; outputDir: string; config?: z.infer<typeof renderConfigSchema>;
  python?: string}) {
  z.string().regex(/^[A-Za-z0-9_-]{1,100}$/).parse(options.inputId);
  for (const value of [options.sourceSha256, options.planSha256, options.snappingSha256]) hash.parse(value);
  const clip = reframeResultSchema.shape.clips.element.parse(options.clip);
  const spec = frameSpecSchema.parse(options.spec);
  if (clip.rank !== spec.rank || clip.qualityStatus !== 'ready' || clip.segments.some(s => s.layout === 'unavailable')) throw new Error('Clip is not ready for rendering.');
  const config = renderConfigSchema.parse(options.config ?? defaultRenderConfig);
  const python = options.python ?? resolve(root, 'prototype/.venv/bin/python');
  const run = promisify(execFile);
  const runtime = {python: (await run(python, ['--version'])).stdout.trim(),
    ffmpeg: (await run('ffmpeg', ['-version'])).stdout, ffprobe: (await run('ffprobe', ['-version'])).stdout};
  const identity = {schemaVersion: 1, stage: 'rendering', inputId: options.inputId,
    sourceSha256: options.sourceSha256, planSha256: options.planSha256, snappingSha256: options.snappingSha256,
    adapterSha256: await checksum(fileURLToPath(import.meta.url)), workerSha256: await checksum(worker),
    config, runtime, spec: frameSpecSchema.parse(options.spec), clip: options.clip, media: options.media};
  const key = digest(identity), dir = resolve(options.outputDir);
  await mkdir(dir, {recursive: true, mode: 0o700});
  const path = resolve(dir, `${options.inputId}-rank-${options.spec.rank}-${key}.mp4`);
  const receiptPath = path.replace(/\.mp4$/, '.json');
  if (await checksum(options.sourcePath) !== options.sourceSha256) throw new Error('Source video checksum changed.');
  const verification = {action: 'verify', outputPath: path, spec: options.spec, config, media: options.media};
  try {
    const saved = receiptSchema.parse(await json(receiptPath));
    if (JSON.stringify(saved.identity) !== JSON.stringify(identity) || await checksum(path) !== saved.output.sha256) throw new Error('Saved identity/hash differs.');
    if (saved.reuseSource) {
      const origin = saved.reuseSource;
      if (dirname(resolve(origin.receiptPath)) !== dir || await checksum(origin.receiptPath) !== origin.receiptSha256) throw new Error('Saved reuse provenance differs.');
      const old = receiptSchema.parse(await json(origin.receiptPath));
      const oldIdentity = z.record(z.string(), z.unknown()).parse(old.identity);
      if (old.reuseSource || oldIdentity.adapterSha256 !== origin.adapterSha256
        || JSON.stringify(encoderIdentity(old.identity)) !== JSON.stringify(encoderIdentity(identity))
        || JSON.stringify(old.output) !== JSON.stringify(saved.output)) throw new Error('Saved reuse source is incompatible.');
    }
    const output = validateOutput(saved.output, options.spec, config, options.media.audioPresent);
    const checked = metadataSchema.parse(await invokeRender(verification, python));
    if (JSON.stringify(checked) !== JSON.stringify(output.metadata)) throw new Error('Saved media verification differs.');
    return {path, receiptPath, receiptSha256: await checksum(receiptPath), reused: true, ...output};
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw new Error(`Saved render is invalid; it will not be overwritten. ${error instanceof Error ? error.message : ''}`);
    // A receipt without media, or media without its completed receipt, needs explicit inspection.
    for (const existing of [path, receiptPath]) {
      try {await stat(existing); throw new Error('An incomplete saved render exists; inspect it before recovery.');}
      catch (e) {if (!(e instanceof Error && 'code' in e && e.code === 'ENOENT')) throw e;}
    }
  }
  // Adapter validation can evolve without changing the encoded request or Python worker.
  // Revalidate compatible original evidence and copy its bytes; preserve every old artifact.
  const prefix = `${options.inputId}-rank-${options.spec.rank}-`;
  for (const name of (await readdir(dir)).sort()) {
    if (!name.startsWith(prefix) || !/\-[a-f0-9]{64}\.json$/.test(name)) continue;
    const oldReceiptPath = resolve(dir, name);
    let old: z.infer<typeof receiptSchema>;
    try {
      old = receiptSchema.parse(await json(oldReceiptPath));
      if (old.reuseSource || JSON.stringify(encoderIdentity(old.identity)) !== JSON.stringify(encoderIdentity(identity))) continue;
    } catch {continue;}
    const oldIdentity = z.record(z.string(), z.unknown()).parse(old.identity);
    if (basename(oldReceiptPath) !== `${prefix}${digest(old.identity)}.json`) throw new Error('Saved compatible render identity/name differs; it will not be overwritten.');
    const oldPath = oldReceiptPath.replace(/\.json$/, '.mp4');
    const started = performance.now();
    const output = validateOutput(old.output, options.spec, config, options.media.audioPresent);
    if (await checksum(oldPath) !== output.sha256) throw new Error('Saved compatible render is corrupt; it will not be overwritten.');
    const checked = metadataSchema.parse(await invokeRender({...verification, outputPath: oldPath}, python));
    if (JSON.stringify(checked) !== JSON.stringify(output.metadata)) throw new Error('Compatible saved media failed current verification.');
    const copied = resolve(dir, `.reuse-${randomUUID()}.mp4`);
    await copyFile(oldPath, copied, constants.COPYFILE_EXCL);
    if (await checksum(copied) !== output.sha256 || await checksum(worker) !== identity.workerSha256) throw new Error('Copied media or encoder changed before publication.');
    await link(copied, path); await unlink(copied);
    await publishTranscript(receiptPath, {identity, output, reuseSource: {receiptPath: oldReceiptPath,
      receiptSha256: await checksum(oldReceiptPath), adapterSha256: hash.parse(oldIdentity.adapterSha256),
      verificationSeconds: (performance.now() - started) / 1000}});
    return {path, receiptPath, receiptSha256: await checksum(receiptPath), reused: true, ...output};
  }
  const temporary = resolve(dir, `.render-${randomUUID()}.mp4`);
  const value = await invokeRender({action: 'render', outputPath: temporary, sourcePath: options.sourcePath,
    spec: options.spec, clip: options.clip, media: options.media, config}, python);
  const output = validateOutput(value, options.spec, config, options.media.audioPresent);
  if (await checksum(temporary) !== output.sha256 || await checksum(worker) !== identity.workerSha256) throw new Error('Rendered media or worker changed before publication.');
  await link(temporary, path); await unlink(temporary);
  await publishTranscript(receiptPath, {identity, output});
  return {path, receiptPath, receiptSha256: await checksum(receiptPath), reused: false, ...output};
}
export async function renderIndex(reframingIndexPath: string, snappingIndexPath: string) {
  const framePlannerSha256 = await checksum(framePlanner);
  const frameRuntime=await Promise.all([
    promisify(execFile)('ffprobe',['-version']),
    promisify(execFile)(resolve(root,'prototype/.venv/bin/python'),['--version'])]);
  const frameRuntimeSha256=digest(frameRuntime.map(r=>r.stdout));
  const reframing = reframeIndexSchema.parse(await json(reframingIndexPath));
  const snapping = snapIndexSchema.parse(await json(snappingIndexPath));
  if (reframing.snappingIndexSha256 !== await checksum(snappingIndexPath) || reframing.completeCorpus !== snapping.completeCorpus
    || reframing.entries.length !== snapping.entries.length || new Set(reframing.entries.map(e => e.inputId)).size !== reframing.entries.length
    || new Set(snapping.entries.map(e => e.inputId)).size !== snapping.entries.length) throw new Error('Rendering indexes differ.');
  const manifest = manifestSchema.parse(await json(resolve(root, 'prototype/corpus-manifest.json')));
  // Preflight all input identities and geometries before beginning any encode.
  const prepared = [];
  const frameReviews: (z.infer<typeof frameReviewSchema> & {inputId: string; snappingSha256: string})[] = [];
  const sourceTimelines: {inputId:string;sourceSha256:string;sourceFrameCount:number;timestampedSourceFrameCount:number;excludedUntimedTailFrames:number;framePlanEvidence:{path:string;sha256:string}}[]=[];
  for (const entry of reframing.entries) {
    const snapEntry = snapping.entries.find(e => e.inputId === entry.inputId);
    const source = manifest.files.find(f => f.id === entry.inputId && f.duration_eligible);
    if (!snapEntry || !source || !manifest.permission_record) throw new Error('Missing approved source/snapping entry.');
    for (const [path, expected] of [[entry.path, entry.sha256], [snapEntry.path, snapEntry.sha256], [snapEntry.analysisPath, snapEntry.analysisSha256]] as const) {
      if (await checksum(path) !== expected) throw new Error('Rendering input checksum changed.');
    }
    const plan = reframeResultSchema.parse(await json(entry.path)), snap = snapSchema.parse(await json(snapEntry.path));
    const analysis = analysisResultSchema.parse(await json(snapEntry.analysisPath));
    const sourcePath = resolve(root, source.working_copy?.path ?? source.path), sourceSha256 = source.working_copy?.sha256 ?? source.sha256;
    if (await checksum(sourcePath) !== sourceSha256 || plan.inputId !== entry.inputId || snap.inputId !== entry.inputId
      || plan.snappingSha256 !== snapEntry.sha256 || plan.analysisSha256 !== snapEntry.analysisSha256
      || plan.transcriptSha256 !== snapEntry.transcriptSha256 || analysis.transcriptSha256 !== snapEntry.transcriptSha256
      || snap.analysisSha256 !== snapEntry.analysisSha256 || snap.transcriptSha256 !== snapEntry.transcriptSha256
      || snap.sourceSha256 !== source.sha256 || plan.sourceSha256 !== source.sha256 || analysis.sourceSha256 !== source.sha256
      || snap.readyCount !== snap.decisions.length) throw new Error('Render source, plan or transcript identity differs.');
    validateReframe(plan, renderingReframeRequest(plan.config, analysis, {inputId: entry.inputId,
      analysisSha256: snapEntry.analysisSha256, snappingSha256: snapEntry.sha256, transcriptSha256: snapEntry.transcriptSha256},
      snap.decisions.map(c => ({rank: c.proposal.rank, start: c.start, end: c.end}))));
    process.stderr.write(`${entry.inputId}: inspecting source frame timestamps.\n`);
    const workerSha256=await checksum(worker);
    const framePlan=await cachedFramePlan({sourcePath,sourceSha256,planSha256:entry.sha256,snappingSha256:snapEntry.sha256,
      plannerSha256:framePlannerSha256,workerSha256,runtimeSha256:frameRuntimeSha256},
      {sourcePath,plan,cuts:snap.decisions},async request=>{
        const planned=validateFrameOutcomes(await invokeFramePlanner(request),snap.decisions);
        if(await checksum(worker)!==workerSha256||await checksum(framePlanner)!==framePlannerSha256)throw new Error('Frame-planning code changed during the probe.');
        return planned;
      },resolve(root,'prototype/outputs/frame-plans'));
    const probed = validateFrameOutcomes(framePlan.value, snap.decisions);
    process.stderr.write(`${entry.inputId}: ${framePlan.reused?'reused verified':'saved'} source-frame plan.\n`);
    if (probed.width !== plan.media.width || probed.height !== plan.media.height || probed.sourceOriginSeconds !== plan.media.sourceOriginSeconds) throw new Error('Frame probe geometry differs.');
    sourceTimelines.push({inputId:entry.inputId,sourceSha256,sourceFrameCount:probed.sourceFrameCount,
      timestampedSourceFrameCount:probed.timestampedSourceFrameCount??probed.sourceFrameCount,excludedUntimedTailFrames:probed.excludedUntimedTailFrames,
      framePlanEvidence:{path:framePlan.path,sha256:framePlan.sha256}});
    frameReviews.push(...probed.reviews.map(r => ({...r, inputId: entry.inputId, snappingSha256: snapEntry.sha256})));
    if (probed.reviews.length) process.stderr.write(`${entry.inputId}: ${probed.clips.length} frame-ready clips; ${probed.reviews.length} additional frame-review outcomes retained.\n`);
    prepared.push({entry, snapEntry, plan, sourcePath, sourceSha256, specs: probed.clips});
  }
  if (await checksum(framePlanner) !== framePlannerSha256) throw new Error('Frame planner changed during preflight.');
  const entries = [];
  for (const item of prepared) for (const [i, spec] of item.specs.entries()) {
    process.stderr.write(`${item.entry.inputId}, clip ${i + 1}/${item.specs.length}: verifying saved output or encoding ${spec.frameTimes.length} frames.\n`);
    const output = await renderClip({sourcePath: item.sourcePath, sourceSha256: item.sourceSha256, planSha256: item.entry.sha256,
      snappingSha256: item.snapEntry.sha256, inputId: item.entry.inputId, clip: item.plan.clips.find(c => c.rank === spec.rank)!, spec,
      media: item.plan.media, outputDir: resolve(root, 'prototype/outputs/rendering')});
    entries.push({inputId: item.entry.inputId, rank: spec.rank, sourceStart: spec.sourceStart, sourceEnd: spec.sourceEnd,
      path: output.path, sha256: output.sha256, receiptPath: output.receiptPath, receiptSha256: output.receiptSha256,
      metadata: output.metadata, metrics: output.metrics});
    process.stderr.write(`${item.entry.inputId}, rank ${spec.rank}: ${output.reused ? 'reused and verified' : 'rendered and verified'}; ${output.metadata.frameCount} frames.\n`);
  }
  const result = {schemaVersion: 1, stage: 'rendering', reframingIndexSha256: await checksum(reframingIndexPath),
    snappingIndexSha256: await checksum(snappingIndexPath), framePlannerSha256,
    completeCorpus: snapping.completeCorpus && frameReviews.length === 0, frameReviews, sourceTimelines, entries};
  const path = resolve(root, 'prototype/outputs/rendering', `corpus-${digest(result)}.json`);
  await mkdir(dirname(path), {recursive: true, mode: 0o700});
  await publishTranscript(path, result);
  return {path, videos: prepared.length, clips: entries.length, reviewCount: frameReviews.length, completeCorpus: result.completeCorpus};
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [reframing, snapping] = process.argv.slice(2);
    if (!reframing || !snapping || process.argv.length !== 4) throw new Error('Expected REFRAMING_INDEX.json SNAPPING_INDEX.json.');
    console.log(JSON.stringify(await renderIndex(resolve(reframing), resolve(snapping))));
  } catch (error) {console.error(error instanceof Error ? error.message : 'Rendering failed.'); process.exitCode = 1;}
}
