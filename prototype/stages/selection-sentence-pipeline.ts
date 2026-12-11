import {z} from 'zod';
import {transcriptSchema} from './transcript-schema.ts';
import {analysisResultSchema} from './analysis-schema.ts';
import {clipSchema, validateCandidates} from './selection-schema.ts';
import {requestBody, type Message} from './selection-request.ts';
import {planSentenceWindows, sentenceMessages, preflightSentenceCandidates, sentenceRankingMessages,
  sentenceBoundaryPlanningSchema, rankingContextSchema, sentenceRankingContextMessages} from './selection-sentences.ts';
import {validateFrameOutcomes, type FrameSpec} from './render.ts';
import {countRequestTokens} from './selection-rate.ts';

type Clip=z.infer<typeof clipSchema>;
type Counter=(bodies:unknown[])=>Promise<number[]>;
type RequestContext={kind:'section'|'ranking';ordinal:number;count:number;window?:{start:number;end:number};pool?:Clip[]};
const boundary=z.object({allowedInterval:z.object({min:z.number(),max:z.number()}).passthrough()}).passthrough();
const cutSchema=z.object({status:z.literal('snapped'),start:z.number(),end:z.number(),proposal:clipSchema,
  startBoundary:boundary,endBoundary:boundary}).passthrough();
export type SentencePipelineCut=z.infer<typeof cutSchema>;

/**
 * Executor owns provider receipts, the one malformed-output repair, uncertainty handling
 * and the per-attempt money guard. This orchestration has no default provider transport.
 * Native planner must probe the verified source and persist its evidence before returning.
 */
export type SentencePipelineDependencies={
  request:(messages:Message[],context:RequestContext)=>Promise<unknown>;
  nativeFrames:(cuts:SentencePipelineCut[])=>Promise<unknown>;
  counter?:Counter;
  maxExecutorCalls:number;
  boundaryPlanning?:z.infer<typeof sentenceBoundaryPlanningSchema>;
  rankingContext?:z.infer<typeof rankingContextSchema>;
};

async function fits(messages:Message[],counter:Counter){
  const counts=await counter([requestBody(messages)]);
  if(counts.length!==1||!Number.isSafeInteger(counts[0])||counts[0]!<0)throw Error('Invalid sentence-pipeline token count.');
  return counts[0]!<=4800;
}

/** Full orchestration with injected I/O: no credentials, automatic fallback or implicit retries. */
export async function runSentencePipeline(transcriptValue:unknown,analysisValue:unknown,io:SentencePipelineDependencies){
  const transcript=transcriptSchema.parse(transcriptValue),analysis=analysisResultSchema.parse(analysisValue);
  if(transcript.inputId!==analysis.inputId||transcript.sourceSha256!==analysis.sourceSha256
    ||transcript.durationSeconds!==analysis.durationSeconds)throw Error('Sentence-pipeline input identities differ.');
  z.number().int().min(1).max(1000).parse(io.maxExecutorCalls);
  const boundaryPlanning=sentenceBoundaryPlanningSchema.optional().parse(io.boundaryPlanning);
  const rankingContext=rankingContextSchema.optional().parse(io.rankingContext);
  const counter=io.counter??countRequestTokens,windows=await planSentenceWindows(transcript,analysis,counter);
  let executorCalls=0;
  const execute=async(messages:Message[],context:Omit<RequestContext,'ordinal'>)=>{
    if(executorCalls>=io.maxExecutorCalls)throw Error('Sentence-pipeline executor limit reached; no further request submitted.');
    if(!await fits(messages,counter))throw Error('Sentence-pipeline request exceeds the token budget; no request submitted.');
    executorCalls++;
    return validateCandidates(await io.request(messages,{...context,ordinal:executorCalls}),transcript.durationSeconds,context.count).clips;
  };
  const sections=[];
  const proposals:{key:string;proposal:Clip}[]=[];
  for(const [i,window] of windows.entries()){
    const requestWindow={start:window.start,end:window.end};
    const clips=await execute(sentenceMessages(transcript,analysis,3,requestWindow),{kind:'section',count:3,window:requestWindow});
    if(clips.some(c=>c.start<window.start||c.end>window.end))throw Error('Section candidate crosses its supplied context window.');
    sections.push({section:i+1,window,clips});
    for(const proposal of clips)proposals.push({key:`section-${i+1}-rank-${proposal.rank}`,proposal});
  }
  const preflight=preflightSentenceCandidates(transcript,analysis,proposals,boundaryPlanning);
  const eligible=preflight.filter(c=>c.status==='eligible');
  const native:{key:string;clip:Clip;spec:FrameSpec}[]=[];
  const nativeReviews:{key:string;reason:string}[]=[];
  const nativeBatches=[];
  // The existing native protocol supports up to twenty unique local ranks per batch.
  for(let offset=0;offset<eligible.length;offset+=20){
    const batch=eligible.slice(offset,offset+20);
    const cuts=batch.map((c,i)=>{
      const decision=cutSchema.parse(c.decision);
      return {...decision,proposal:{...decision.proposal,rank:i+1}};
    });
    const frames=validateFrameOutcomes(await io.nativeFrames(cuts),cuts);
    nativeBatches.push({keys:batch.map(c=>c.key),cuts,frames});
    for(const review of frames.reviews)nativeReviews.push({key:batch[review.rank-1]!.key,reason:review.reason});
    for(const spec of frames.clips){
      const candidate=batch[spec.rank-1]!;
      const words=transcript.segments.flatMap(s=>s.words);
      if(words.some(w=>[spec.sourceStart,spec.sourceEnd].some(t=>w.start!+1e-7<t&&t<w.end!-1e-7)))
        throw Error('Native sentence candidate intersects a timed word.');
      native.push({key:candidate.key,clip:{...candidate.proposal,start:spec.sourceStart,end:spec.sourceEnd},spec});
    }
  }
  // Quantization may move two formerly distinct passages closer; keep those exclusions explicit.
  const pool:typeof native=[];
  const nativeOverlapReviews:{key:string;reason:'substantially_overlapping_after_native_frames'}[]=[];
  for(const candidate of native){
    if(pool.some(p=>Math.max(0,Math.min(p.clip.end,candidate.clip.end)-Math.max(p.clip.start,candidate.clip.start))
      /Math.min(p.clip.end-p.clip.start,candidate.clip.end-candidate.clip.start)>=.75))
      nativeOverlapReviews.push({key:candidate.key,reason:'substantially_overlapping_after_native_frames'});
    else pool.push(candidate);
  }
  const evidence={schemaVersion:1,profile:'sentence-v3',inputId:transcript.inputId,windows,sections,preflight,nativeBatches,
    ...(boundaryPlanning?{boundaryPlanning}:{}),
    ...(rankingContext?{rankingContext}:{}),
    nativeReviews,nativeOverlapReviews,eligiblePool:pool,
    proposalCount:proposals.length,frameEligibleCount:pool.length,
    newEditorialKeepRate:null,completeCorpus:false};
  if(pool.length<10)return {...evidence,status:'insufficient_candidates' as const,executorCalls,clips:[],rankingRounds:[]};

  let retained:Clip[]=[],cursor=0;
  const rankingRounds:{keys:string[];count:number;selected:Clip[]}[]=[];
  // Exactly ten survivors need no paid ranking request merely to permute their order.
  if(pool.length===10)retained=pool.map((p,i)=>({...p.clip,rank:i+1}));
  else while(cursor<pool.length){
    let take=Math.min(20-retained.length,pool.length-cursor);
    let candidates:Clip[],messages:Message[],count:number;
    while(true){
      candidates=[...retained,...pool.slice(cursor,cursor+take).map(p=>p.clip)].map((c,i)=>({...c,rank:i+1}));
      count=Math.min(10,candidates.length);
      messages=rankingContext?sentenceRankingContextMessages(transcript,analysis,candidates,count,rankingContext)
        :sentenceRankingMessages(transcript,analysis,candidates,count);
      if(await fits(messages,counter))break;
      if(take===1)throw Error('Full-passage ranking cannot fit the token budget; no speech was truncated.');
      take--;
    }
    const selected=await execute(messages,{kind:'ranking',count,pool:candidates});
    if(selected.some(c=>!candidates.some(p=>p.start===c.start&&p.end===c.end&&p.hookLine===c.hookLine)))
      throw Error('Ranking invented or changed a preflight candidate.');
    const keys=candidates.map(c=>pool.find(p=>p.clip.start===c.start&&p.clip.end===c.end&&p.clip.hookLine===c.hookLine)!.key);
    rankingRounds.push({keys,count,selected});retained=selected;cursor+=take;
  }
  const final=validateCandidates({clips:retained},transcript.durationSeconds,10).clips;
  const selected=final.map(clip=>{
    const source=pool.find(p=>p.clip.start===clip.start&&p.clip.end===clip.end&&p.clip.hookLine===clip.hookLine);
    if(!source)throw Error('Final sentence candidate has no native provenance.');
    return {key:source.key,clip,spec:{...source.spec,rank:clip.rank}};
  });
  return {...evidence,status:'complete' as const,executorCalls,clips:final,selected,rankingRounds,
    cutsStatus:'native_frame_preflight_complete_requires_semantic_and_finished_media_review'};
}
