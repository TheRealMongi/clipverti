import {createHash} from 'node:crypto';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {snapFiles, sentenceEvidenceSchema} from '../stages/snap-cuts.ts';
import {renderableSubset} from '../stages/render-subset.ts';
import {reframeIndex} from '../stages/reframe.ts';
import {renderIndex} from '../stages/render.ts';
import {publishTranscript} from '../stages/transcript-corpus.ts';
import {checksum} from '../stages/transcription-input.ts';
import {clipSchema} from '../stages/selection-schema.ts';

const hash = z.string().regex(/^[a-f0-9]{64}$/);
const ref = z.object({path: z.string().min(1), sha256: hash}).strict();
const planSchema = z.object({schemaVersion: z.literal(1), stage: z.literal('owner_edit_recovery_plan'),
  approval: z.literal('owner_approved_task_1_9_quality_recovery'), outputDir: z.string().min(1),
  boundaryPreference: z.literal('measured_frame_room').optional(),
  sources: z.array(z.object({inputId: z.string(), transcript: ref, analysis: ref, selection: ref,
    draft: ref, baselineRenderingIndex: ref, baselineOwnerChangedRanks: z.array(z.number().int().positive()),
    sentenceEvidence: ref.optional()}).strict()).min(1)}).strict();
const feedbackSchema = z.object({rank: z.number().int().positive(), reason: z.string(),
  requestedSourceRanges: z.array(z.object({start: z.number().nonnegative(), end: z.number().positive()}).strict()).optional(),
  momentWorthKeeping: z.boolean().optional(), originalProposalKeepDecision: z.boolean().optional()}).passthrough();
const selectionSchema = z.object({inputId: z.string(), sourceSha256: hash, transcriptSha256: hash,
  analysisSha256: hash, clips: z.array(clipSchema).length(10)}).passthrough();
const read = async (path: string): Promise<unknown> => JSON.parse(await readFile(path, 'utf8')) as unknown;
const digest = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');

/** Outward snapping must not undo a separately requested trim. */
export function preservesRequestedTrim(request: {start: number; end: number}, actual: {start: number; end: number},
  reference: {start: number; end: number}) {
  return !(request.start > reference.start + 1e-7 && actual.start <= reference.start + 1e-7)
    && !(request.end < reference.end - 1e-7 && actual.end >= reference.end - 1e-7);
}

export function observedFrameGap(specs: readonly {frameTimes: readonly number[]; endBoundaryFrame: number}[]) {
  let largest = 0;
  for (const spec of specs) {
    const times = [...spec.frameTimes, spec.endBoundaryFrame];
    if (!spec.frameTimes.length || times.some(t => !Number.isFinite(t) || t < 0)) throw new Error('Invalid measured frame schedule.');
    for (let i = 1; i < times.length; i++) {
      const gap = times[i]! - times[i - 1]!;
      if (gap <= 0) throw new Error('Invalid measured frame schedule.');
      largest = Math.max(largest, gap);
    }
  }
  if (!largest) throw new Error('No measured frame intervals available.');
  return largest;
}

/** Separate owner-requested cohort. No model calls and no changes to sealed reviews. */
export async function recoverOwnerEdits(planValue: unknown, mode: 'prepare' | 'run') {
  const plan = planSchema.parse(planValue);
  if (new Set(plan.sources.map(s => s.inputId)).size !== plan.sources.length) throw new Error('Duplicate recovery source.');
  const folder = resolve(plan.outputDir); await mkdir(folder, {recursive: true, mode: 0o700});
  // Validate the entire planned cohort before publishing selections or encoding.
  for (const source of plan.sources) for (const r of [source.transcript, source.analysis, source.selection,
    source.draft, source.baselineRenderingIndex, ...(source.sentenceEvidence ? [source.sentenceEvidence] : [])]) {
    if (await checksum(r.path) !== r.sha256) throw new Error(`Recovery input changed: ${source.inputId}.`);
  }
  const entries: Record<string, unknown>[] = [];
  const save = async () => {
    const result = {schemaVersion: 1, stage: 'owner_edit_recovery', mode, plan,
      implementationSha256: await checksum(fileURLToPath(import.meta.url)),
      scope: 'Owner-amended development cohort. Original model reviews and denominator unchanged. Rendered edits require follow-up viewing; no Keep decisions inferred.', entries};
    const path = resolve(folder, `owner-recovery-${digest(result)}.json`); await publishTranscript(path, result);
    return {path, processedSources: entries.length};
  };
  for (const source of plan.sources) {
    for (const r of [source.transcript, source.analysis, source.selection, source.draft, source.baselineRenderingIndex,
      ...(source.sentenceEvidence ? [source.sentenceEvidence] : [])]) {
      if (await checksum(r.path) !== r.sha256) throw new Error(`Recovery input changed before source processing: ${source.inputId}.`);
    }
    process.stderr.write(`${source.inputId}: preparing owner-requested revisions.\n`);
    const original = selectionSchema.parse(await read(source.selection.path));
    const baseline = z.object({entries: z.array(z.object({inputId: z.string(), rank: z.number().int(),
      sourceStart: z.number(), sourceEnd: z.number(), receiptPath: z.string(), receiptSha256: hash}).passthrough())}).passthrough().parse(await read(source.baselineRenderingIndex.path));
    if (baseline.entries.some(e => e.inputId !== source.inputId)) throw new Error('Baseline rendering source differs.');
    const frameSchedules: {frameTimes: number[]; endBoundaryFrame: number}[] = [];
    if (plan.boundaryPreference) for (const e of baseline.entries) {
      if (await checksum(e.receiptPath) !== e.receiptSha256) throw new Error('Measured frame-gap receipt changed.');
      const receipt = z.object({identity: z.object({inputId: z.string(), spec: z.object({
        frameTimes: z.array(z.number().finite().nonnegative()).min(1), endBoundaryFrame: z.number().finite().nonnegative(),
      }).passthrough()}).passthrough()}).passthrough().parse(await read(e.receiptPath));
      if (receipt.identity.inputId !== source.inputId) throw new Error('Measured frame-gap source differs.');
      frameSchedules.push(receipt.identity.spec);
    }
    const preferredFrameGapSeconds = plan.boundaryPreference ? observedFrameGap(frameSchedules) : undefined;
    const draft = z.object({inputId: z.string(), momentFeedback: z.array(feedbackSchema).optional()}).passthrough().parse(await read(source.draft.path));
    if (original.inputId !== source.inputId || draft.inputId !== source.inputId) throw new Error('Recovery source identity differs.');
    if (source.sentenceEvidence) sentenceEvidenceSchema.parse(await read(source.sentenceEvidence.path));
    const accepted: {rank: number; start: number; end: number; reason: string}[] = [];
    const pending: {rank: number; reason: string}[] = [];
    for (const f of draft.momentFeedback ?? []) {
      if (f.momentWorthKeeping !== true || f.originalProposalKeepDecision !== false) throw new Error('Owner amendment verdict is not explicit.');
      if (!f.requestedSourceRanges || f.requestedSourceRanges.length !== 1) {
        pending.push({rank: f.rank, reason: 'Multipart or unresolved range requires its own validated edit plan.'}); continue;
      }
      const range = f.requestedSourceRanges[0]!;
      if (range.end - range.start < 20 || range.end - range.start > 90) {
        pending.push({rank: f.rank, reason: 'Requested duration outside unchanged 20–90 second limit.'}); continue;
      }
      if (!original.clips.some(c => c.rank === f.rank) || accepted.some(a => a.rank === f.rank)) throw new Error('Unknown or duplicate amendment rank.');
      accepted.push({rank: f.rank, ...range, reason: f.reason});
    }
    if (!accepted.length) {entries.push({inputId: source.inputId, pending, status: 'no_single_range_requests'}); await save(); continue;}
    const clips = original.clips.map(c => {
      const amended = accepted.find(a => a.rank === c.rank);
      return amended ? {...c, start: amended.start, end: amended.end,
        hookLine: `Owner-requested revision of proposal ${c.rank}; follow-up review required.`} : c;
    });
    const selection = {schemaVersion: 2, stage: 'selection', inputId: source.inputId,
      sourceSha256: original.sourceSha256, transcriptSha256: original.transcriptSha256,
      analysisSha256: original.analysisSha256, cutsStatus: 'proposed_requires_snapping', clips,
      ownerAmendment: {cohort: 'owner_amended_quality_recovery', originalSelection: source.selection,
        reviewDraft: source.draft, requests: accepted, pending}};
    const selectionPath = resolve(folder, `${source.inputId}-owner-selection-${digest(selection)}.json`);
    await publishTranscript(selectionPath, selection);
    const snapped = await snapFiles({transcriptPath: source.transcript.path, analysisPath: source.analysis.path,
      selectionPath, outputDir: folder, contextPolicy: 'preserve_requested_interval',
      ...(plan.boundaryPreference ? {boundaryPreference: plan.boundaryPreference} : {}),
      ...(preferredFrameGapSeconds !== undefined ? {preferredFrameGapSeconds} : {}),
      ...(source.sentenceEvidence ? {sentenceEvidencePath: source.sentenceEvidence.path} : {})});
    const whole = await read(snapped.path);
    const safe = renderableSubset(whole, snapped.sha256);
    const requestedRanks = accepted.map(a => a.rank);
    const candidates = safe?.decisions.filter(d => requestedRanks.includes(d.proposal.rank)) ?? [];
    const chosen = candidates.filter(d => {
      const old = baseline.entries.find(e => e.rank === d.proposal.rank && !source.baselineOwnerChangedRanks.includes(e.rank));
      const requested = accepted.find(a => a.rank === d.proposal.rank)!;
      return !old || preservesRequestedTrim(requested, d, {start: old.sourceStart, end: old.sourceEnd});
    });
    const base = {inputId: source.inputId, selectionPath, snapping: snapped, requestedRanks, pending,
      ...(preferredFrameGapSeconds !== undefined ? {preferredFrameGapSeconds} : {}),
      trimUndoneRanks: candidates.filter(c => !chosen.includes(c)).map(c => c.proposal.rank),
      boundaryReadyRanks: chosen.map(d => d.proposal.rank),
      boundaryBlockedRanks: requestedRanks.filter(r => !chosen.some(c => c.proposal.rank === r))};
    if (!safe || !chosen.length) {entries.push({...base, status: 'needs_boundary_review'}); await save(); continue;}
    const subset = {...safe, scope: 'owner_requested_render_subset_only', originalBenchmarkUnchanged: true,
      requestedRanks, excludedProposalRanks: original.clips.filter(c => !chosen.some(d => d.proposal.rank === c.rank)).map(c => c.rank),
      decisions: chosen, readyCount: chosen.length};
    const subsetPath = resolve(folder, `${source.inputId}-owner-subset-${digest(subset)}.json`);
    await publishTranscript(subsetPath, subset);
    const index = {schemaVersion: 1, stage: 'snapping', completeCorpus: false, entries: [{inputId: source.inputId,
      path: subsetPath, sha256: await checksum(subsetPath), transcriptPath: source.transcript.path,
      transcriptSha256: source.transcript.sha256, analysisPath: source.analysis.path, analysisSha256: source.analysis.sha256}]};
    const indexPath = resolve(folder, `${source.inputId}-owner-snapping-index-${digest(index)}.json`);
    await publishTranscript(indexPath, index);
    if (mode === 'prepare') {entries.push({...base, status: 'prepared', snappingIndexPath: indexPath}); await save(); continue;}
    const reframed = await reframeIndex(indexPath);
    const rendered = await renderIndex(reframed.path, indexPath);
    entries.push({...base, status: 'render_attempted_requires_followup_review', reframing: reframed, rendering: rendered});
    await save();
  }
  return save();
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [mode, path] = process.argv.slice(2);
    if (!path || process.argv.length !== 4 || !['--prepare', '--run'].includes(mode ?? '')) throw new Error('Expected --prepare|--run PLAN.json.');
    console.log(JSON.stringify(await recoverOwnerEdits(await read(resolve(path)), mode === '--run' ? 'run' : 'prepare')));
  } catch (e) {console.error(e instanceof Error ? e.message : 'Owner recovery failed.'); process.exitCode = 1;}
}
