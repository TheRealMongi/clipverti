import {expect,it} from 'vitest';
import {blindPicksSchema,comparePicks} from './review.ts';
const blind={schemaVersion:1,inputId:'TEST',sourceSha256:'a'.repeat(64),sourceDuration:1800,reviewer:'Editor',sawAppPicksBeforeSubmission:false,
  submittedAt:'2026-10-18T10:00:00.000Z',picks:Array.from({length:5},(_,i)=>({rank:i+1,start:i*100,end:i*100+30,reason:'Clear payoff'}))};
const clips=Array.from({length:10},(_,i)=>({rank:i+1,start:i*100,end:i*100+30,hookLine:'Hook'}));
const review={schemaVersion:1,inputId:'TEST',reviewer:'Editor',blindPicksSha256:'b'.repeat(64),selectionSha256:'c'.repeat(64),variant:'raw_model',
  submittedAt:'2026-10-18T11:00:00.000Z',decisions:clips.map(c=>({rank:c.rank,keep:c.rank<=6,reason:'Editorial judgement'}))};
it('separates the 60 percent keep threshold from one-to-one top-five temporal matching',()=>{
  const r=comparePicks(blind,clips,review);expect(r.keepRate).toBe(.6);expect(r.meetsProposedKeepTarget).toBe(true);expect(r.independentTopFiveMatched).toBe(5);
  expect(comparePicks(blind,clips,{...review,decisions:review.decisions.map(d=>({...d,keep:d.rank<=5}))}).meetsProposedKeepTarget).toBe(false);
});
it('rejects exposed, incomplete, duplicate, out-of-bounds or prematurely submitted reviews',()=>{
  expect(()=>blindPicksSchema.parse({...blind,sawAppPicksBeforeSubmission:true})).toThrow();
  expect(()=>blindPicksSchema.parse({...blind,picks:blind.picks.slice(0,4)})).toThrow();
  expect(()=>blindPicksSchema.parse({...blind,picks:blind.picks.map(p=>({...p,start:0,end:30}))})).toThrow();
  expect(()=>comparePicks(blind,clips,{...review,submittedAt:'2026-10-17T11:00:00.000Z'})).toThrow();
  expect(()=>comparePicks(blind,clips,{...review,decisions:review.decisions.slice(0,9)})).toThrow();
  expect(()=>comparePicks(blind,clips,{...review,reviewer:'Someone else'})).toThrow();
});

it('pins decisions to the saved artifacts and rejects relabelling owner amendments as model output',async()=>{
  const {mkdtemp,writeFile,rm}=await import('node:fs/promises');
  const {tmpdir}=await import('node:os');const {join}=await import('node:path');
  const {saveBlindPicks,evaluateReview}=await import('./review.ts');
  const {checksum}=await import('../stages/transcription-input.ts');
  const dir=await mkdtemp(join(tmpdir(),'clipverti-editor-'));
  try {
    const b=await saveBlindPicks(blind,dir),s=join(dir,'selection.json'),r=join(dir,'review.json');
    await writeFile(s,JSON.stringify({inputId:'TEST',sourceSha256:blind.sourceSha256,clips,ownerAmendment:{approved:true}}));
    await writeFile(r,JSON.stringify({...review,blindPicksSha256:b.sha256,selectionSha256:await checksum(s)}));
    await expect(evaluateReview(b.path,s,r)).rejects.toThrow('variants differ');
    await writeFile(r,JSON.stringify({...review,variant:'owner_amended',blindPicksSha256:b.sha256,selectionSha256:await checksum(s)}));
    expect((await evaluateReview(b.path,s,r)).variant).toBe('owner_amended');
    await writeFile(s,'changed');await expect(evaluateReview(b.path,s,r)).rejects.toThrow();
  }finally{await rm(dir,{recursive:true,force:true});}
});

it('does not score incomplete corpora or mix amended picks into the model-only benchmark',async()=>{
 const {aggregateComparisons}=await import('./review.ts');
 const rows=[{inputId:'A',variant:'raw_model',kept:1,candidates:2},{inputId:'B',variant:'raw_model',kept:1,candidates:8},
   {inputId:'A',variant:'owner_amended',kept:2,candidates:2}];
 expect(aggregateComparisons(rows,['A','B'],'raw_model')).toMatchObject({ready:true,kept:2,candidates:10,keepRate:.2});
 const pending=aggregateComparisons(rows,['A','B','C'],'raw_model');expect(pending.ready).toBe(false);expect(pending).not.toHaveProperty('keepRate');
 expect(aggregateComparisons(rows,['A'],'owner_amended')).toMatchObject({ready:true,keepRate:1});
 expect(()=>aggregateComparisons([...rows,rows[0]],['A','B'],'raw_model')).toThrow();
});
