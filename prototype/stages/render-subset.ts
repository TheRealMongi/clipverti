import {createHash} from 'node:crypto';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {checksum} from './transcription-input.ts';
import {publishTranscript} from './transcript-corpus.ts';
import {z} from 'zod';
import {clipSchema} from './selection-schema.ts';
const time=z.number().finite().nonnegative();
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const boundary=z.object({time,allowedInterval:z.object({min:time,max:time}).passthrough()}).passthrough();
const accepted=z.object({status:z.literal('snapped'),proposal:clipSchema,start:time,end:time,
  startBoundary:boundary,endBoundary:boundary}).passthrough();
const rejected=z.object({status:z.literal('needs_review'),proposal:clipSchema,
  reason:z.enum(['no_safe_duration_within_shift_limit','duplicate_after_snapping'])}).passthrough();
const snapping=z.object({schemaVersion:z.literal(1),stage:z.literal('snapping'),inputId:z.string(),
  sourceSha256:hash,analysisSha256:hash,transcriptSha256:hash,
  readyCount:z.number().int().nonnegative(),reviewCount:z.number().int().nonnegative(),
  qualityStatus:z.enum(['ready','needs_review']),decisions:z.array(z.discriminatedUnion('status',[accepted,rejected])).min(1).max(20)}).passthrough();
/** Derive an explicitly labelled render-only view; retain the entire original benchmark. */
export function renderableSubset(value:unknown,originalSha256:string) {
  const record=snapping.parse(value);hash.parse(originalSha256);
  const safe=record.decisions.filter(d=>d.status==='snapped'),flagged=record.decisions.filter(d=>d.status==='needs_review');
  if(safe.length!==record.readyCount||flagged.length!==record.reviewCount||new Set(record.decisions.map(d=>d.proposal.rank)).size!==record.decisions.length
    ||record.qualityStatus!==(flagged.length?'needs_review':'ready')) throw new Error('Original snapping counts, ranks or status differ.');
  for(const cut of safe) if(cut.end-cut.start<20||cut.end-cut.start>90||cut.startBoundary.time!==cut.start||cut.endBoundary.time!==cut.end
    ||cut.start<cut.startBoundary.allowedInterval.min||cut.start>cut.startBoundary.allowedInterval.max
    ||cut.end<cut.endBoundary.allowedInterval.min||cut.end>cut.endBoundary.allowedInterval.max) throw new Error('Subset contains an unsafe original cut.');
  if(!safe.length)return null;
  return {...record,scope:'renderable_subset_only',subsetOfSha256:originalSha256,
    originalCandidateCount:record.decisions.length,originalReadyCount:record.readyCount,originalReviewCount:record.reviewCount,
    excludedProposalRanks:flagged.map(d=>d.proposal.rank),
    evaluationDenominator:record.decisions.length,
    metricsScope:'Original full-candidate snapping evaluation; subset derivation adds no inference or rendering.',
    decisions:safe,readyCount:safe.length,reviewCount:0,qualityStatus:'ready' as const};
}

export async function publishRenderableSubset(originalPath:string,outputDir:string) {
  const bytes=await readFile(originalPath);
  const originalSha256=createHash('sha256').update(bytes).digest('hex');
  const value=renderableSubset(JSON.parse(bytes.toString('utf8')) as unknown,originalSha256);
  if(!value)return null;
  const key=createHash('sha256').update(JSON.stringify(value)).digest('hex');
  const path=resolve(outputDir,`${value.inputId}-render-subset-${key}.json`);
  await mkdir(outputDir,{recursive:true,mode:0o700});await publishTranscript(path,value);
  return {path,sha256:await checksum(path),originalPath,originalSha256,
    originalCandidateCount:value.originalCandidateCount,renderableCount:value.readyCount,excludedProposalRanks:value.excludedProposalRanks};
}
