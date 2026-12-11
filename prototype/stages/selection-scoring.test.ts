import {expect,it} from 'vitest';
import {pipelineFixture} from './selection-sentence-pipeline.fixture.ts';
import {sentenceRankingContextMessages} from './selection-sentences.ts';
import {scoringMessages,scoringRequestBody,planScoringBatches,validateScoringResponse,mergeCandidateScores,
  type ScoringCandidate,type CandidateScore} from './selection-scoring.ts';

function candidate(i:number,start=i*100):ScoringCandidate{
  return {id:`candidate-${i}`,clip:{start,end:start+80,hookLine:`Complete point ${i}`,rank:1},
    spec:{rank:1,sourceStart:start,sourceEnd:start+80,frameTimes:[start,start+1],endBoundaryFrame:start+80,
      sourceFirstFrame:i*1000,sourceEndFrameExclusive:i*1000+2}};
}
function fixture(){return pipelineFixture(Array.from({length:1700},(_,i)=>({text:`Fullword${i}.`,start:i,end:i+.5})));}
const context={beforeSeconds:0,afterSeconds:20};
const scores=(pool:ScoringCandidate[],level=4):{scores:CandidateScore[]}=>({scores:pool.map(c=>({candidateId:c.id,
  completeness:level,value:level,hook:level,clarity:level,honesty:level,reason:'Complete included point.'}))});

it('preserves exact complete passage and outside-context payloads with stable IDs',()=>{
  const f=fixture(),pool=[candidate(1),candidate(2)];
  const canonical=sentenceRankingContextMessages(f.transcript,f.analysis,pool.map((c,i)=>({...c.clip,rank:i+1})),2,context);
  const actual=scoringMessages(f.transcript,f.analysis,pool,context);
  for(const index of [1,2]){
    const expected=JSON.parse(canonical[index]!.content),received=JSON.parse(actual[index]!.content);
    received.candidates.forEach((c:Record<string,unknown>,i:number)=>{expect(c.candidateId).toBe(pool[i]!.id);delete c.candidateId;});
    expect(received).toEqual(expected);
  }
  expect(actual[0]!.content).toContain('not a batch-relative curve');
  const body=scoringRequestBody(actual);
  expect(body.response_format.json_schema.name).toBe('candidate_scores');
  expect(body.response_format.json_schema.schema.required).toEqual(['scores']);
  expect(body.response_format.json_schema.schema.properties.scores.items.required).toContain('candidateId');
});

it('packs dense long passages into small batches while covering every candidate once',async()=>{
  const f=fixture(),pool=Array.from({length:13},(_,i)=>candidate(i));
  const batches=await planScoringBatches(f.transcript,f.analysis,pool,context,async bodies=>bodies.map(body=>{
    const data=JSON.parse((body as {messages:{content:string}[]}).messages[1]!.content);
    return data.candidates.length*1700;
  }));
  expect(batches.map(b=>b.candidateIds.length)).toEqual([2,2,2,2,2,2,1]);
  expect(batches.flatMap(b=>b.candidateIds)).toEqual(pool.map(c=>c.id));
  expect(batches.every(b=>b.inputTokens<=4800)).toBe(true);
  for(const batch of batches){
    const subset=pool.filter(c=>batch.candidateIds.includes(c.id));
    expect(batch.messages).toEqual(scoringMessages(f.transcript,f.analysis,subset,context));
  }
});

it('refuses an oversized singleton or invalid counter rather than cutting speech',async()=>{
  const f=fixture();
  await expect(planScoringBatches(f.transcript,f.analysis,[candidate(0)],context,async()=>[4801])).rejects.toThrow('nothing truncated');
  await expect(planScoringBatches(f.transcript,f.analysis,[candidate(0)],context,async()=>[NaN])).rejects.toThrow('tokenizer');
});

it('rejects missing, duplicate, unknown, retimed, fractional and out-of-range score records',()=>{
  const pool=[candidate(0),candidate(1)],valid=scores(pool);
  expect(validateScoringResponse(valid,pool.map(c=>c.id))).toEqual(valid.scores);
  const bad=[{scores:valid.scores.slice(0,1)},{scores:[valid.scores[0],valid.scores[0]]},
    {scores:[valid.scores[0],{...valid.scores[1],candidateId:'unknown'}]},
    {scores:[valid.scores[0],{...valid.scores[1],start:100}]},
    {scores:[valid.scores[0],{...valid.scores[1],completeness:3.5}]},
    {scores:[valid.scores[0],{...valid.scores[1],honesty:5}]}];
  for(const value of bad)expect(()=>validateScoringResponse(value,pool.map(c=>c.id))).toThrow();
});

it('merges all batches deterministically without changing hooks, bounds or frame schedules',()=>{
  const pool=Array.from({length:13},(_,i)=>candidate(i)),responses=[scores(pool.slice(0,7)),scores(pool.slice(7))];
  const first=mergeCandidateScores(pool,responses),second=mergeCandidateScores([...pool].reverse(),
    responses.map(r=>({scores:[...r.scores].reverse()})).reverse());
  expect(first).toEqual(second);expect(first.status).toBe('complete');expect(first.selected).toHaveLength(10);
  expect(first.selected.map(s=>s.candidate.id)).toEqual(pool.slice(0,10).map(c=>c.id));
  for(const [i,item] of first.selected.entries()){
    expect(item.clip).toEqual({...item.candidate.clip,rank:i+1});expect(item.spec).toEqual({...item.candidate.spec,rank:i+1});
  }
  expect(first.editorialKeepRate).toBeNull();
});

it('excludes misleading/incomplete or overlapping passages without padding to ten',()=>{
  const pool=Array.from({length:12},(_,i)=>candidate(i));pool[1]=candidate(1,10);
  const response=scores(pool);response.scores[2]!.completeness=2;response.scores[3]!.honesty=2;
  const result=mergeCandidateScores(pool,[{scores:response.scores.slice(0,6)},{scores:response.scores.slice(6)}]);
  expect(result.status).toBe('insufficient_candidates');expect(result.selected).toHaveLength(9);
  expect(result.excluded.map(e=>e.id)).toEqual(expect.arrayContaining(['candidate-1','candidate-2','candidate-3']));
});

it('refuses incomplete global score coverage and altered native bounds',()=>{
  const f=fixture(),pool=[candidate(0),candidate(1)];
  expect(()=>mergeCandidateScores(pool,[scores(pool.slice(0,1))])).toThrow('every eligible candidate');
  expect(()=>mergeCandidateScores(pool,[scores(pool),scores(pool)])).toThrow();
  const altered=structuredClone(pool);altered[0]!.clip.end++;
  expect(()=>scoringMessages(f.transcript,f.analysis,altered,context)).toThrow();
  expect(()=>scoringMessages(f.transcript,f.analysis,[pool[0],pool[0]],context)).toThrow('unique');
});
