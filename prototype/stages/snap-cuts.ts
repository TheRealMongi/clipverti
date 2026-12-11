import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { analysisResultSchema } from './analysis-schema.ts';
import { transcriptSchema, wordSchema } from './transcript-schema.ts';
import { clipSchema, validateCandidates } from './selection-schema.ts';
import { checksum } from './transcription-input.ts';
import { publishTranscript } from './transcript-corpus.ts';
import {reviewedContextEnd} from './reviewed-context-end.ts';
import {sentenceRestartSchema, validateReviewedRestarts, type SentenceRestart} from './reviewed-restarts.ts';
import {sentenceAbandonmentSchema, validateReviewedAbandonments, type SentenceAbandonment} from './reviewed-abandonments.ts';
import {sentenceReformulationSchema, validateReviewedReformulations, type SentenceReformulation} from './reviewed-reformulations.ts';

const time = z.number().finite().nonnegative();
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const epsilon = 1e-9;
export const snapConfigSchema = z.object({maxShiftSeconds: z.number().positive().max(60),
  shotSnapSeconds: z.number().positive().max(2), shotGuardSeconds: z.number().positive().max(1),
  minRetainedFraction: z.number().min(.5).max(1)}).strict();
export const defaultSnapConfig = snapConfigSchema.parse({maxShiftSeconds: 30, shotSnapSeconds: .35,
  shotGuardSeconds: .12, minRetainedFraction: .5});
const wordIndex = z.number().int().nonnegative();
export const sentenceCompletionSchema = z.object({firstWordIndex: wordIndex, contextFirstWordIndex: wordIndex,
  terminalWordIndex: wordIndex, contextText: z.string().min(1), reviewer: z.string().trim().min(1),
  reason: z.string().trim().min(1)}).strict();
export const sentenceEvidenceSchema = z.object({schemaVersion: z.literal(1),
  stage: z.literal('reviewed_sentence_completions'), inputId: z.string(), sourceSha256: hash,
  transcriptSha256: hash, completions: z.array(sentenceCompletionSchema).min(1).max(1000),
  reformulations: z.array(sentenceReformulationSchema).max(1000).optional(),
  abandonments: z.array(sentenceAbandonmentSchema).max(1000).optional(),
  restarts: z.array(sentenceRestartSchema).max(1000).optional()}).strict();
type SentenceCompletion = z.infer<typeof sentenceCompletionSchema>;
const requestSchema = z.object({inputId: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),
  durationSeconds: time.positive().max(5400), words: z.array(wordSchema).min(1),
  cutTimes: z.array(time), clips: z.array(clipSchema).min(1).max(20), config: snapConfigSchema,
  sentenceCompletions: z.array(sentenceCompletionSchema).max(1000).optional(),
  sentenceRestarts: z.array(sentenceRestartSchema).max(1000).optional(),
  sentenceReformulations: z.array(sentenceReformulationSchema).max(1000).optional(),
  sentenceAbandonments: z.array(sentenceAbandonmentSchema).max(1000).optional(),
  contextPolicy: z.literal('preserve_requested_interval').optional(),
  boundaryPreference: z.literal('measured_frame_room').optional(),
  preferredFrameGapSeconds: time.positive().optional()}).strict().superRefine((v, c) => {
    if ((v.boundaryPreference !== undefined) !== (v.preferredFrameGapSeconds !== undefined))
      c.addIssue({code: 'custom', message: 'Frame-room preference needs its measured frame interval.'});
  });
type Word = z.infer<typeof wordSchema> & {start: number; end: number; speaker: string; index: number};
type Clip = z.infer<typeof clipSchema>;
type Config = z.infer<typeof snapConfigSchema>;
type Sentence = {start: number; end: number; firstWord: number; lastWord: number; complete: boolean};
type Gap = {min: number; max: number; sentenceFirstWord: number; sentenceLastWord: number};
type Boundary = {time: number; kind: 'sentence_word' | 'sentence_gap' | 'shot' | 'shot_guard_edge';
  allowedInterval: Gap; nearestShotSeconds: number | null; score: number};
export type SnapDecision = {status: 'snapped'; proposal: Clip; start: number; end: number;
  startBoundary: Boundary; endBoundary: Boundary; retainedFraction: number; deltaStart: number; deltaEnd: number}
  | {status: 'needs_review'; proposal: Clip; reason: 'no_safe_duration_within_shift_limit' | 'duplicate_after_snapping'};

/** Conservative punctuation evidence; neither a pause nor a provider segment is a sentence end. */
export function isSentenceEnd(text: string): boolean {
  const bare = text.trim().replace(/["'”’\])}]+$/u, '');
  if (/[!?]$/u.test(bare)) return true;
  if (!bare.endsWith('.') || /(?:\.{2,}|…)$/u.test(bare)) return false;
  if (/^(?:[a-z]\.){2,}$/iu.test(bare) || /^[A-Z]\.$/u.test(bare) || /^\d+\.$/u.test(bare)) return false;
  return !/^(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e)\.$/iu.test(bare);
}

function sentenceSpans(words: Word[], completions: SentenceCompletion[], restartValues: SentenceRestart[], abandonmentValues: SentenceAbandonment[], reformulationValues: SentenceReformulation[]): Sentence[] {
  const reviewed = new Map<number, {end: number; terminalWord: number}>();
  for (const completion of completions) {
    const a = words.findIndex(w => w.index === completion.contextFirstWordIndex);
    const b = words.findIndex(w => w.index === completion.terminalWordIndex);
    const first = words.findIndex(w => w.index === completion.firstWordIndex);
    const context = words.slice(a, b + 1);
    // An annotation records a reviewed lexical completion, not a pause or label change.
    if (a < 0 || b < a || first < a || first > b || reviewed.has(completion.firstWordIndex)
      || !isSentenceEnd(words[b]!.text) || context.slice(0, -1).some(w => isSentenceEnd(w.text))
      || (a > 0 && !isSentenceEnd(words[a - 1]!.text))
      || context.map(w => w.text).join(' ') !== completion.contextText
      || words[first]!.speaker === words[b]!.speaker) throw new Error('Reviewed sentence completion differs from the exact complete transcript context.');
    reviewed.set(completion.firstWordIndex, {end: reviewedContextEnd(context), terminalWord: words[b]!.index});
  }
  const restarts = validateReviewedRestarts(words, restartValues, isSentenceEnd);
  if ([...restarts.values()].some(r => reviewed.has(r.fragmentFirstWordIndex))) throw new Error('Sentence completion conflicts with reviewed restart.');
  const abandonments = validateReviewedAbandonments(words, abandonmentValues, isSentenceEnd);
  const transitions = new Map([...restarts].map(([i, v]) => [i, {fragmentFirstWordIndex: v.fragmentFirstWordIndex}]));
  for (const [i, v] of abandonments) {
    if (transitions.has(i) || [...transitions.values()].some(t => t.fragmentFirstWordIndex === v.fragmentFirstWordIndex)
      || reviewed.has(v.fragmentFirstWordIndex)) throw new Error('Conflicting reviewed abandonment.');
    transitions.set(i, {fragmentFirstWordIndex: v.fragmentFirstWordIndex});
  }
  const reformulations = validateReviewedReformulations(words, reformulationValues, isSentenceEnd);
  for (const [i, v] of reformulations) {
    if (transitions.has(i) || [...transitions.values()].some(t => t.fragmentFirstWordIndex === v.fragmentFirstWordIndex)
      || reviewed.has(v.fragmentFirstWordIndex)) throw new Error('Conflicting reviewed reformulation.');
    transitions.set(i, {fragmentFirstWordIndex: v.fragmentFirstWordIndex});
  }
  const consumedRestarts = new Set<number>();
  const consumed = new Set<number>();
  const speakers = new Map<string, Word[]>();
  for (const word of words) {
    const stream = speakers.get(word.speaker) ?? []; stream.push(word); speakers.set(word.speaker, stream);
  }
  const spans: Sentence[] = [];
  for (const stream of speakers.values()) {
    let first = 0;
    for (let i = 0; i < stream.length; i++) {
      const restart = transitions.get(stream[i]!.index);
      if (restart) {
        if (first === i || stream[first]!.index !== restart.fragmentFirstWordIndex) throw new Error('Reviewed restart does not match the pending fragment.');
        const prior = stream.slice(first, i);
        spans.push({start: prior[0]!.start, end: Math.max(...prior.map(w => w.end)),
          firstWord: prior[0]!.index, lastWord: prior.at(-1)!.index, complete: false});
        first = i; consumedRestarts.add(stream[i]!.index);
      }
      const completion = reviewed.get(stream[first]!.index);
      if (completion && stream[i]!.start <= completion.end) {
        if (stream[i]!.end > completion.end) throw new Error('Reviewed completion crosses unfinished speech.');
        if (i + 1 === stream.length || stream[i + 1]!.start >= completion.end) {
          spans.push({start: stream[first]!.start, end: completion.end, firstWord: stream[first]!.index,
            lastWord: completion.terminalWord, complete: true});
          consumed.add(stream[first]!.index); first = i + 1; continue;
        }
      }
      if (isSentenceEnd(stream[i]!.text)) {
        spans.push({start: stream[first]!.start, end: Math.max(...stream.slice(first, i + 1).map(w => w.end)),
          firstWord: stream[first]!.index, lastWord: stream[i]!.index, complete: true}); first = i + 1;
      }
    }
    if (first < stream.length) spans.push({start: stream[first]!.start, end: Math.max(...stream.slice(first).map(w => w.end)),
      firstWord: stream[first]!.index, lastWord: stream.at(-1)!.index, complete: false});
  }
  if (consumedRestarts.size !== transitions.size) throw new Error('Unused reviewed restart.');
  if (consumed.size !== reviewed.size) throw new Error('Reviewed completion does not identify the beginning of an unfinished speaker sentence.');
  return spans;
}
function safeAt(t: number, words: Word[], sentences: Sentence[]): boolean {
  return !words.some(w => w.start < t && t < w.end) && !sentences.some(s => s.start < t && t < s.end);
}
function gaps(words: Word[], sentences: Sentence[], duration: number) {
  const starts: Gap[] = [], ends: Gap[] = [];
  for (const sentence of sentences) {
    if (safeAt(sentence.start, words, sentences)) {
      const precedingEnd = words.reduce((n, w) => w.end <= sentence.start ? Math.max(n, w.end) : n, 0);
      starts.push({min: precedingEnd, max: sentence.start, sentenceFirstWord: sentence.firstWord, sentenceLastWord: sentence.lastWord});
    }
    if (sentence.complete && safeAt(sentence.end, words, sentences)) {
      const followingStart = words.reduce((n, w) => w.start >= sentence.end ? Math.min(n, w.start) : n, duration);
      ends.push({min: sentence.end, max: followingStart, sentenceFirstWord: sentence.firstWord, sentenceLastWord: sentence.lastWord});
    }
  }
  return {starts, ends};
}
function optionsFor(proposed: number, available: Gap[], role: 'start' | 'end', cuts: number[], config: Config): Boundary[] {
  const options: Boundary[] = [];
  for (const gap of available) {
    const closest = Math.max(gap.min, Math.min(gap.max, proposed));
    const shots = cuts.filter(t => t >= gap.min && t <= gap.max && Math.abs(t - closest) <= config.shotSnapSeconds);
    const times: {time: number; kind: Boundary['kind']}[] = [
      {time: role === 'start' ? gap.max : gap.min, kind: 'sentence_word'}, {time: closest, kind: 'sentence_gap'},
      ...shots.map(time => ({time, kind: 'shot' as const})),
    ];
    for (const cut of cuts) for (const edge of [cut - config.shotGuardSeconds, cut + config.shotGuardSeconds]) {
      if (edge >= gap.min && edge <= gap.max) times.push({time: edge, kind: 'shot_guard_edge'});
    }
    const seen = new Set<string>();
    for (const item of times) {
      if (Math.abs(item.time - proposed) > config.maxShiftSeconds) continue;
      if (cuts.some(cut => Math.abs(item.time - cut) > epsilon && Math.abs(item.time - cut) < config.shotGuardSeconds - epsilon)) continue;
      const key = `${item.time}:${item.kind}`; if (seen.has(key)) continue; seen.add(key);
      let min = gap.min, max = gap.max;
      for (const cut of cuts) {
        if (Math.abs(item.time - cut) <= epsilon) {min = item.time; max = item.time; break;}
        if (cut < item.time) min = Math.max(min, cut + config.shotGuardSeconds);
        else max = Math.min(max, cut - config.shotGuardSeconds);
      }
      options.push({...item, allowedInterval: {...gap, min, max},
        nearestShotSeconds: cuts.length ? Math.min(...cuts.map(c => Math.abs(c - item.time))) : null,
        score: Math.abs(item.time - proposed) + (shots.length && item.kind !== 'shot' ? config.shotSnapSeconds : 0)});
    }
  }
  return options;
}

export function snapCuts(value: unknown): {inputId: string; durationSeconds: number; config: Config; decisions: SnapDecision[];
  sentenceCount: number; incompleteSentenceCount: number; readyCount: number; reviewCount: number} {
  const request = requestSchema.parse(value);
  validateCandidates({clips: request.clips}, request.durationSeconds, request.clips.length);
  let lastCut = -1;
  for (const cut of request.cutTimes) {
    if (cut <= lastCut || cut <= 0 || cut >= request.durationSeconds) throw new Error('Shot changes must be unique, ordered internal source times.');
    lastCut = cut;
  }
  const words: Word[] = request.words.map((word, index) => {
    if (word.start === null || word.end === null || word.speaker === null || word.end > request.durationSeconds) {
      throw new Error('Snapping needs reviewed word timings and speaker labels within the source.');
    }
    return {...word, start: word.start, end: word.end, speaker: word.speaker, index};
  }).sort((a, b) => a.start - b.start || a.index - b.index);
  const sentences = sentenceSpans(words, request.sentenceCompletions ?? [], request.sentenceRestarts ?? [], request.sentenceAbandonments ?? [], request.sentenceReformulations ?? []), available = gaps(words, sentences, request.durationSeconds);
  const decisions: SnapDecision[] = []; const used = new Set<string>();
  for (const proposal of request.clips) {
    const starts = optionsFor(proposal.start, available.starts, 'start', request.cutTimes, request.config);
    const ends = optionsFor(proposal.end, available.ends, 'end', request.cutTimes, request.config);
    let best: {start: Boundary; end: Boundary; retained: number; score: number; pointBoundaries: number} | undefined;
    for (const proposedStart of starts) for (const proposedEnd of ends) {
      if (request.contextPolicy === 'preserve_requested_interval'
        && (proposedStart.time > proposal.start || proposedEnd.time < proposal.end)) continue;
      // The native frame picker must preserve the requested interval too.
      const start = request.contextPolicy === 'preserve_requested_interval'
        ? {...proposedStart, allowedInterval: {...proposedStart.allowedInterval, max: Math.min(proposedStart.allowedInterval.max, proposal.start)}} : proposedStart;
      const end = request.contextPolicy === 'preserve_requested_interval'
        ? {...proposedEnd, allowedInterval: {...proposedEnd.allowedInterval, min: Math.max(proposedEnd.allowedInterval.min, proposal.end)}} : proposedEnd;
      const duration = end.time - start.time;
      const retained = Math.max(0, Math.min(end.time, proposal.end) - Math.max(start.time, proposal.start)) / (proposal.end - proposal.start);
      if (duration < 20 || duration > 90 || retained < request.config.minRetainedFraction) continue;
      const score = start.score + end.score;
      const pointBoundaries = request.boundaryPreference === 'measured_frame_room'
        ? Number(start.allowedInterval.max - start.allowedInterval.min + epsilon < request.preferredFrameGapSeconds!)
          + Number(end.allowedInterval.max - end.allowedInterval.min + epsilon < request.preferredFrameGapSeconds!) : 0;
      if (!best || pointBoundaries < best.pointBoundaries || (pointBoundaries === best.pointBoundaries
        && (score < best.score || (score === best.score && (start.time < best.start.time || (start.time === best.start.time && end.time < best.end.time)))))) {
        best = {start, end, retained, score, pointBoundaries};
      }
    }
    if (!best) {decisions.push({status: 'needs_review', proposal, reason: 'no_safe_duration_within_shift_limit'}); continue;}
    const key = `${best.start.time}:${best.end.time}`;
    if (used.has(key)) {decisions.push({status: 'needs_review', proposal, reason: 'duplicate_after_snapping'}); continue;}
    used.add(key);
    if (!safeAt(best.start.time, words, sentences) || !safeAt(best.end.time, words, sentences)) throw new Error('Computed boundary crosses protected speech.');
    decisions.push({status: 'snapped', proposal, start: best.start.time, end: best.end.time,
      startBoundary: best.start, endBoundary: best.end, retainedFraction: best.retained,
      deltaStart: best.start.time - proposal.start, deltaEnd: best.end.time - proposal.end});
  }
  const readyCount = decisions.filter(d => d.status === 'snapped').length;
  return {inputId: request.inputId, durationSeconds: request.durationSeconds, config: request.config, decisions,
    sentenceCount: sentences.length, incompleteSentenceCount: sentences.filter(s => !s.complete).length,
    readyCount, reviewCount: decisions.length - readyCount};
}

const selectionInputSchema = z.object({schemaVersion: z.literal(2), stage: z.literal('selection'),
  inputId: z.string(), sourceSha256: hash, transcriptSha256: hash, analysisSha256: hash,
  cutsStatus: z.literal('proposed_requires_snapping'), clips: z.array(clipSchema).min(1).max(20)}).passthrough();
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export async function snapFiles(options: {transcriptPath: string; analysisPath: string; selectionPath: string; outputDir: string; config?: Config; sentenceEvidencePath?: string; contextPolicy?: 'preserve_requested_interval'; boundaryPreference?: 'measured_frame_room'; preferredFrameGapSeconds?: number}) {
  const transcript = transcriptSchema.parse(JSON.parse(await readFile(options.transcriptPath, 'utf8')));
  const analysis = analysisResultSchema.parse(JSON.parse(await readFile(options.analysisPath, 'utf8')));
  const selection = selectionInputSchema.parse(JSON.parse(await readFile(options.selectionPath, 'utf8')));
  const transcriptSha256 = await checksum(options.transcriptPath), analysisSha256 = await checksum(options.analysisPath);
  if (selection.transcriptSha256 !== transcriptSha256 || analysis.transcriptSha256 !== transcriptSha256
    || selection.analysisSha256 !== analysisSha256 || selection.inputId !== transcript.inputId || analysis.inputId !== transcript.inputId
    || selection.sourceSha256 !== transcript.sourceSha256 || analysis.sourceSha256 !== transcript.sourceSha256
    || analysis.durationSeconds !== transcript.durationSeconds) throw new Error('Snapping inputs do not refer to the same source and transcript.');
  const config = snapConfigSchema.parse(options.config ?? defaultSnapConfig);
  const evidence = options.sentenceEvidencePath ? sentenceEvidenceSchema.parse(JSON.parse(await readFile(options.sentenceEvidencePath, 'utf8'))) : undefined;
  if (evidence && (evidence.inputId !== transcript.inputId || evidence.sourceSha256 !== transcript.sourceSha256
    || evidence.transcriptSha256 !== transcriptSha256)) throw new Error('Sentence evidence belongs to a different source or transcript.');
  const identity = {schemaVersion: 1, stage: 'snapping', inputId: transcript.inputId, sourceSha256: transcript.sourceSha256,
    transcriptSha256, analysisSha256, selectionSha256: await checksum(options.selectionPath),
    implementationSha256: await checksum(fileURLToPath(import.meta.url)), config,
    ...(options.contextPolicy ? {contextPolicy: options.contextPolicy} : {}),
    ...(options.boundaryPreference ? {boundaryPreference: options.boundaryPreference} : {}),
    ...(options.preferredFrameGapSeconds !== undefined ? {preferredFrameGapSeconds: options.preferredFrameGapSeconds} : {}),
    ...(evidence?.reformulations?.length ? {sentenceReformulationImplementationSha256: await checksum(resolve(dirname(fileURLToPath(import.meta.url)), 'reviewed-reformulations.ts'))} : {}),
    ...(evidence?.abandonments?.length ? {sentenceAbandonmentImplementationSha256: await checksum(resolve(dirname(fileURLToPath(import.meta.url)), 'reviewed-abandonments.ts'))} : {}),
    ...(evidence?.restarts?.length ? {sentenceRestartImplementationSha256: await checksum(resolve(dirname(fileURLToPath(import.meta.url)), 'reviewed-restarts.ts'))} : {}),
    ...(options.sentenceEvidencePath ? {sentenceEvidencePath: resolve(options.sentenceEvidencePath),
      sentenceEvidenceSha256: await checksum(options.sentenceEvidencePath),
      sentenceEvidenceImplementationSha256: await checksum(resolve(dirname(fileURLToPath(import.meta.url)), 'reviewed-context-end.ts'))} : {})};
  const started = performance.now(), cpu = process.cpuUsage();
  const result = snapCuts({inputId: transcript.inputId, durationSeconds: transcript.durationSeconds,
    words: transcript.segments.flatMap(s => s.words), cutTimes: analysis.shots.slice(1).map(s => s.start), clips: selection.clips, config,
    ...(evidence ? {sentenceCompletions: evidence.completions, ...(evidence.reformulations ? {sentenceReformulations: evidence.reformulations} : {}), ...(evidence.abandonments ? {sentenceAbandonments: evidence.abandonments} : {}), ...(evidence.restarts ? {sentenceRestarts: evidence.restarts} : {})} : {}),
    ...(options.contextPolicy ? {contextPolicy: options.contextPolicy} : {}),
    ...(options.boundaryPreference ? {boundaryPreference: options.boundaryPreference} : {}),
    ...(options.preferredFrameGapSeconds !== undefined ? {preferredFrameGapSeconds: options.preferredFrameGapSeconds} : {})});
  const path = resolve(options.outputDir, `${transcript.inputId}-snapping-${digest(identity)}.json`);
  await mkdir(options.outputDir, {recursive: true, mode: 0o700});
  try {
    const existing = JSON.parse(await readFile(path, 'utf8')) as Record<string, unknown>;
    const {metrics: _, ...stable} = existing;
    const expected = {...identity, ...result, qualityStatus: result.reviewCount ? 'needs_review' : 'ready'};
    if (JSON.stringify(stable) !== JSON.stringify(expected)) throw new Error('Saved snapping output differs; it will not be overwritten.');
    z.object({elapsedSeconds: time, cpuSeconds: time, gpuSeconds: z.literal(0), billedUSD: z.literal(0)}).strict().parse(existing.metrics);
    return {path, reused: true, readyCount: result.readyCount, reviewCount: result.reviewCount, sha256: await checksum(path)};
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
      throw new Error('Saved snapping output is invalid; it will not be overwritten. Inspect the saved evidence before recovery.');
    }
  }
  const usedCpu = process.cpuUsage(cpu);
  const metrics = {elapsedSeconds: (performance.now() - started) / 1000, cpuSeconds: (usedCpu.user + usedCpu.system) / 1_000_000,
    gpuSeconds: 0, billedUSD: 0};
  await publishTranscript(path, {...identity, ...result, qualityStatus: result.reviewCount ? 'needs_review' : 'ready', metrics});
  return {path, reused: false, readyCount: result.readyCount, reviewCount: result.reviewCount, sha256: await checksum(path)};
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [transcriptPath, analysisPath, selectionPath, output] = process.argv.slice(2);
    if (!transcriptPath || !analysisPath || !selectionPath || process.argv.length > 6) throw new Error('Expected TRANSCRIPT.json ANALYSIS.json SELECTION.json [OUTPUT_DIRECTORY].');
    const outputDir = output ? resolve(output) : resolve(dirname(selectionPath), 'snapped');
    console.log(JSON.stringify(await snapFiles({transcriptPath: resolve(transcriptPath), analysisPath: resolve(analysisPath), selectionPath: resolve(selectionPath), outputDir})));
  } catch (error) {console.error(error instanceof Error ? error.message : 'Cut snapping failed.'); process.exitCode = 1;}
}
