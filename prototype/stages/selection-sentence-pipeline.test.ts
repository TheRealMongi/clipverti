import {expect,it} from 'vitest';
import {pipelineFixture} from './selection-sentence-pipeline.fixture.ts';
import {runSentencePipeline,type SentencePipelineDependencies,type SentencePipelineCut} from './selection-sentence-pipeline.ts';
import {preflightSentenceCandidates} from './selection-sentences.ts';

function fixture(){
  return pipelineFixture(Array.from({length:360},(_,i)=>({text:`Point${i}.`,start:i*5,end:i*5+1})));
}
function native(limit=Infinity){
  let seen=0;
  return async(cuts:SentencePipelineCut[])=>{
    const clips=[],reviews=[];
    for(const cut of cuts){
      seen++;
      if(seen>limit){reviews.push({rank:cut.proposal.rank,reason:'no_source_frame_in_safe_interval'});continue;}
      const frameTimes=Array.from({length:Math.ceil(cut.end-cut.start)},(_,i)=>cut.start+i).filter(t=>t<cut.end);
      const first=cut.proposal.rank*10000;
      clips.push({rank:cut.proposal.rank,sourceStart:cut.start,sourceEnd:cut.end,frameTimes,endBoundaryFrame:cut.end,
        sourceFirstFrame:first,sourceEndFrameExclusive:first+frameTimes.length});
    }
    return {clips,reviews,width:640,height:360,sourceFrameCount:1_000_000,sourceOriginSeconds:0};
  };
}
function dependencies(limit=Infinity){
  const contexts:Parameters<SentencePipelineDependencies['request']>[1][]=[];
  const messagesSeen:Parameters<SentencePipelineDependencies['request']>[0][]=[];
  const io:SentencePipelineDependencies={maxExecutorCalls:32,counter:async bodies=>bodies.map(()=>100),nativeFrames:native(limit),
    request:async(messages,context)=>{
      contexts.push(context);messagesSeen.push(messages);
      if(context.kind==='section')return {clips:Array.from({length:3},(_,i)=>({rank:i+1,
        start:context.window!.start+5+i*30,end:context.window!.start+30+i*30,hookLine:`Point ${context.window!.start}-${i}`}))};
      return {clips:context.pool!.slice(0,context.count).map((c,i)=>({...c,rank:i+1}))};
    }};
  return {io,contexts,messagesSeen};
}
it('runs generation, context-preserving snapping, native exclusion and full-passage ranking in order',async()=>{
  const f=fixture(),d=dependencies();
  const result=await runSentencePipeline(f.transcript,f.analysis,d.io);
  expect(result.status).toBe('complete');expect(result.clips).toHaveLength(10);
  expect(result.proposalCount).toBe(result.sections.length*3);expect(result.preflight).toHaveLength(result.proposalCount);
  expect(result.rankingRounds.length).toBeGreaterThan(0);
  expect(d.contexts.filter(c=>c.kind==='section')).toHaveLength(result.windows.length);
  const firstRanking=d.contexts.findIndex(c=>c.kind==='ranking');expect(firstRanking).toBe(result.windows.length);
  for(const messages of d.messagesSeen.slice(firstRanking)){
    const data=JSON.parse(messages[1]!.content);expect(data.candidates.every((c:{excerpt:string})=>!c.excerpt.includes(' […] '))).toBe(true);
  }
  if(result.status!=='complete')throw Error('Expected completed simulation');
  for(const selected of result.selected){expect(selected.spec.sourceStart).toBe(selected.clip.start);expect(selected.spec.rank).toBe(selected.clip.rank);}
  expect(result.newEditorialKeepRate).toBeNull();expect(result.completeCorpus).toBe(false);
});
it('does not make a ranking request merely to reorder exactly ten native survivors',async()=>{
  const f=fixture(),d=dependencies(10),r=await runSentencePipeline(f.transcript,f.analysis,d.io);
  expect(r.status).toBe('complete');expect(r.rankingRounds).toEqual([]);expect(r.clips).toHaveLength(10);
  expect(d.contexts.every(c=>c.kind==='section')).toBe(true);
  expect(r.nativeReviews.length).toBe(r.proposalCount-10);
});
it('preserves a short candidate pool and its failures without inventing ten clips',async()=>{
  const f=fixture(),d=dependencies(9),r=await runSentencePipeline(f.transcript,f.analysis,d.io);
  expect(r.status).toBe('insufficient_candidates');expect(r.frameEligibleCount).toBe(9);expect(r.clips).toEqual([]);
  expect(r.nativeReviews.length+r.frameEligibleCount).toBe(r.proposalCount);
  expect(d.contexts.every(c=>c.kind==='section')).toBe(true);
});
it('carries an explicit boundary policy through preflight and retains it as provenance',async()=>{
  const f=fixture(),d=dependencies(9),policy={boundaryPreference:'measured_frame_room' as const,preferredFrameGapSeconds:.04};
  d.io.boundaryPlanning=policy;
  const result=await runSentencePipeline(f.transcript,f.analysis,d.io);
  const proposals=result.sections.flatMap(s=>s.clips.map(proposal=>({key:`section-${s.section}-rank-${proposal.rank}`,proposal})));
  expect(result.preflight).toEqual(preflightSentenceCandidates(f.transcript,f.analysis,proposals,policy));
  expect(result).toMatchObject({boundaryPlanning:policy,status:'insufficient_candidates',frameEligibleCount:9});
  expect(result.clips).toEqual([]);expect(d.contexts.every(c=>c.kind==='section')).toBe(true);
  const ordinary=dependencies(9),baseline=await runSentencePipeline(f.transcript,f.analysis,ordinary.io);
  expect(baseline).not.toHaveProperty('boundaryPlanning');
});
it('rejects invalid scoped boundary policy before generation',async()=>{
  const f=fixture(),d=dependencies();d.io.boundaryPlanning={boundaryPreference:'measured_frame_room',preferredFrameGapSeconds:0};
  await expect(runSentencePipeline(f.transcript,f.analysis,d.io)).rejects.toThrow();expect(d.contexts).toEqual([]);
});
it('reports sentence-unsafe proposals before invoking any native planner or ranking',async()=>{
  const f=fixture();for(const segment of f.transcript.segments)for(const word of segment.words)word.text=word.text.replace('.','');
  f.transcript.segments[0]!.text=f.transcript.segments[0]!.words.map(w=>w.text).join(' ');
  const d=dependencies();let frames=0;d.io.nativeFrames=async()=>{frames++;throw Error('Must not probe unsafe cuts');};
  const r=await runSentencePipeline(f.transcript,f.analysis,d.io);
  expect(r.status).toBe('insufficient_candidates');expect(frames).toBe(0);
  expect(r.preflight.every(c=>c.status==='needs_review')).toBe(true);
});
it('rejects missing native outcomes rather than silently losing proposals',async()=>{
  const f=fixture(),d=dependencies();d.io.nativeFrames=async()=>({clips:[],reviews:[],width:640,height:360,sourceFrameCount:100,sourceOriginSeconds:0});
  await expect(runSentencePipeline(f.transcript,f.analysis,d.io)).rejects.toThrow('omitted');
});
it('stops on an uncertain executor error and enforces its logical-call bound',async()=>{
  const f=fixture(),d=dependencies();let calls=0;
  d.io.request=async()=>{calls++;throw Error('unknown outcome');};
  await expect(runSentencePipeline(f.transcript,f.analysis,d.io)).rejects.toThrow('unknown outcome');expect(calls).toBe(1);
  const bounded=dependencies();bounded.io.maxExecutorCalls=1;
  await expect(runSentencePipeline(f.transcript,f.analysis,bounded.io)).rejects.toThrow('executor limit');expect(bounded.contexts).toHaveLength(1);
});
it('rejects section timestamps crossing their actual supplied context window',async()=>{
  const f=fixture(),d=dependencies(),original=d.io.request;
  d.io.request=async(messages,context)=>{
    const response=await original(messages,context) as {clips:{start:number;end:number}[]};
    response.clips[0]!.start=290;response.clips[0]!.end=320;return response;
  };
  await expect(runSentencePipeline(f.transcript,f.analysis,d.io)).rejects.toThrow('context window');
});
it('rejects rankings which alter native-eligible candidates',async()=>{
  const f=fixture(),d=dependencies(),original=d.io.request;
  d.io.request=async(messages,context)=>{
    const response=await original(messages,context) as {clips:{start:number}[]};
    if(context.kind==='ranking')response.clips[0]!.start+=.1;return response;
  };
  await expect(runSentencePipeline(f.transcript,f.analysis,d.io)).rejects.toThrow('invented or changed');
});
it('shrinks ranking batches instead of dropping speech to meet the token allowance',async()=>{
  const f=fixture(),d=dependencies();
  d.io.counter=async bodies=>bodies.map(body=>{
    const data=JSON.parse((body as {messages:{content:string}[]}).messages[1]!.content);
    return data.candidates?.length>12?5000:100;
  });
  const r=await runSentencePipeline(f.transcript,f.analysis,d.io);
  expect(r.status).toBe('complete');expect(r.rankingRounds.length).toBeGreaterThan(2);
  expect(r.rankingRounds.every(c=>c.keys.length<=12)).toBe(true);
});

it('carries opt-in outside context through bounded ranking without changing generation or candidate content',async()=>{
  const f=fixture(),d=dependencies();d.io.rankingContext={beforeSeconds:0,afterSeconds:20};
  d.io.counter=async bodies=>bodies.map(body=>{
    const messages=(body as {messages:{content:string}[]}).messages;
    const data=JSON.parse(messages[1]!.content);
    return data.candidates?.length>12?5000:100;
  });
  const result=await runSentencePipeline(f.transcript,f.analysis,d.io);
  expect(result.status).toBe('complete');expect(result).toMatchObject({rankingContext:d.io.rankingContext});
  expect(result.rankingRounds.length).toBeGreaterThan(1);
  for(let i=0;i<d.contexts.length;i++){
    const messages=d.messagesSeen[i]!;
    if(d.contexts[i]!.kind==='section')expect(messages).toHaveLength(2);
    else{
      expect(JSON.parse(messages[2]!.content).purpose).toBe('outside_candidate_context_only');
      expect(JSON.parse(messages[1]!.content).candidates.length).toBeLessThanOrEqual(12);
    }
  }
  expect(result.clips).toHaveLength(10);
});
