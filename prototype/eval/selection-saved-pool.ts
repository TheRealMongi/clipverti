import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {checksum} from '../stages/transcription-input.ts';
import {sentenceProviderManifestSchema} from '../stages/selection-sentence-provider-adapter.ts';
import {preflightSentenceCandidates,sentenceBoundaryPlanningSchema} from '../stages/selection-sentences.ts';
import {transcriptSchema} from '../stages/transcript-schema.ts';
import {analysisResultSchema} from '../stages/analysis-schema.ts';
import {clipSchema,validateCandidates} from '../stages/selection-schema.ts';
import {validateFrameOutcomes} from '../stages/render.ts';
import {scoringCandidateSchema,type ScoringCandidate} from '../stages/selection-scoring.ts';

const ref=z.object({path:z.string(),sha256:z.string().regex(/^[a-f0-9]{64}$/)}).strict();
async function read(value:unknown):Promise<unknown>{
  const r=ref.parse(value);if(await checksum(r.path)!==r.sha256)throw Error('Saved selection evidence changed.');
  return JSON.parse(await readFile(r.path,'utf8')) as unknown;
}
const sha=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const object=z.object({}).passthrough();
const boundary=z.object({allowedInterval:z.object({min:z.number(),max:z.number()}).passthrough()}).passthrough();
const storedCut=z.object({status:z.literal('snapped'),start:z.number(),end:z.number(),proposal:clipSchema,
  startBoundary:boundary,endBoundary:boundary}).passthrough();

/** Original pipeline schema order is part of the saved JSON checksum identity. */
export function canonicalNativeCuts(decisions:unknown[]){
  return z.array(storedCut).min(1).max(20).parse(decisions).map((decision,index)=>
    ({...decision,proposal:{...decision.proposal,rank:index+1}}));
}

/** Reconstruct the original pool exclusively from checksum-bound saved responses/frame checks. */
export async function restoreNativeScoringPool(value:unknown){
  const scope=z.object({manifest:ref,sections:z.array(ref).min(1),nativeEvidence:z.array(ref).min(1),
    boundaryPlanning:sentenceBoundaryPlanningSchema}).strict().parse(value);
  const manifest=sentenceProviderManifestSchema.parse(await read(scope.manifest));
  for(const r of manifest.implementations)await readBytes(r);
  const transcript=transcriptSchema.parse(await read(manifest.transcript));
  const analysis=analysisResultSchema.parse(await read(manifest.analysis));
  if(analysis.transcriptSha256!==manifest.transcript.sha256||analysis.sourceSha256!==transcript.sourceSha256
    ||analysis.inputId!==transcript.inputId||analysis.durationSeconds!==transcript.durationSeconds)
    throw Error('Saved pool transcript/analysis identities differ.');
  if(scope.sections.length!==manifest.sections.length)throw Error('Saved sections do not cover the original manifest.');
  const proposals=[];
  for(const [i,r] of scope.sections.entries()){
    const saved=z.object({context:object,response:object,providerEvidence:ref.passthrough()}).parse(await read(r));
    const context=saved.context;
    if(context.kind!=='section'||context.ordinal!==i+1||context.count!==3
      ||JSON.stringify(context.window)!==JSON.stringify({start:manifest.sections[i]!.start,end:manifest.sections[i]!.end}))
      throw Error('Saved generation section identity differs.');
    const result=object.parse(await read(ref.parse({path:saved.providerEvidence.path,sha256:saved.providerEvidence.sha256})));
    if(JSON.stringify(result.clips)!==JSON.stringify(saved.response.clips))throw Error('Saved generation response differs from provider evidence.');
    const clips=validateCandidates(saved.response,transcript.durationSeconds,3).clips;
    for(const clip of clips){
      if(clip.start<manifest.sections[i]!.start||clip.end>manifest.sections[i]!.end)throw Error('Saved candidate exceeds its source section.');
      proposals.push({key:`section-${i+1}-rank-${clip.rank}`,proposal:clip});
    }
  }
  const preflight=preflightSentenceCandidates(transcript,analysis,proposals,scope.boundaryPlanning);
  const eligible=preflight.filter(c=>c.status==='eligible'),pool:ScoringCandidate[]=[],nativeReviews=[],overlapReviews=[];
  if(scope.nativeEvidence.length!==Math.ceil(eligible.length/20))throw Error('Saved frame batches omitted or added candidates.');
  for(const [i,r] of scope.nativeEvidence.entries()){
    const saved=z.object({adapter:ref,frames:ref,reused:z.boolean()}).strict().parse(await read(r));
    const adapter=z.object({inputs:object,physicalSource:ref,implementations:z.array(ref)}).passthrough().parse(await read(saved.adapter));
    for(const item of adapter.implementations)await readBytes(item);
    if(JSON.stringify(adapter.inputs.transcript)!==JSON.stringify(manifest.transcript)
      ||JSON.stringify(adapter.inputs.analysis)!==JSON.stringify(manifest.analysis)
      ||JSON.stringify(adapter.inputs.boundaryPlanning)!==JSON.stringify(scope.boundaryPlanning)
      ||adapter.physicalSource.sha256!==transcript.sourceSha256)throw Error('Saved native adapter input identity differs.');
    await readBytes(adapter.physicalSource);
    const batch=eligible.slice(i*20,i*20+20);
    const cuts=canonicalNativeCuts(batch.map(candidate=>candidate.decision));
    const frame=z.object({identity:object,result:z.unknown()}).strict().parse(await read(saved.frames));
    if(frame.identity.sourceSha256!==transcript.sourceSha256||frame.identity.planSha256!==saved.adapter.sha256
      ||frame.identity.snappingSha256!==sha(cuts))throw Error('Saved native frame identity differs from reconstructed cuts.');
    const result=validateFrameOutcomes(frame.result,cuts);
    if(result.width!==analysis.media.width||result.height!==analysis.media.height
      ||result.sourceOriginSeconds!==analysis.media.sourceOriginSeconds)throw Error('Saved native geometry differs.');
    nativeReviews.push(...result.reviews.map(review=>({id:batch[review.rank-1]!.key,reason:review.reason})));
    for(const spec of result.clips){
      if(transcript.segments.flatMap(s=>s.words).some(w=>[spec.sourceStart,spec.sourceEnd].some(t=>w.start!+1e-7<t&&t<w.end!-1e-7)))
        throw Error('Saved native boundary intersects source speech.');
      const original=batch[spec.rank-1]!;
      const candidate=scoringCandidateSchema.parse({id:original.key,clip:{...original.proposal,start:spec.sourceStart,end:spec.sourceEnd},spec});
      if(pool.some(other=>Math.max(0,Math.min(other.clip.end,candidate.clip.end)-Math.max(other.clip.start,candidate.clip.start))
        /Math.min(other.clip.end-other.clip.start,candidate.clip.end-candidate.clip.start)>=.75))overlapReviews.push(candidate.id);
      else pool.push(candidate);
    }
  }
  return {pool,preflight,nativeReviews,overlapReviews,proposalCount:proposals.length,providerCalls:0,nativeProbeCalls:0};
}
async function readBytes(value:unknown){const r=ref.parse(value);if(await checksum(resolve(r.path))!==r.sha256)throw Error('Saved pool implementation/source changed.');}
