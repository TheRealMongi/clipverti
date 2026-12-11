import{expect,it}from'vitest';
import{renderableSubset}from'./render-subset.ts';
const proposal=(rank:number)=>({rank,start:20,end:50,hookLine:'An editorial moment'});
const safe={status:'snapped',proposal:proposal(2),start:20,end:50,
  startBoundary:{time:20,allowedInterval:{min:19,max:20}},endBoundary:{time:50,allowedInterval:{min:50,max:51}}};
const flagged={status:'needs_review',proposal:proposal(1),reason:'no_safe_duration_within_shift_limit'};
const record={schemaVersion:1,stage:'snapping',inputId:'TEST',sourceSha256:'a'.repeat(64),analysisSha256:'b'.repeat(64),transcriptSha256:'c'.repeat(64),
  readyCount:1,reviewCount:1,qualityStatus:'needs_review',decisions:[flagged,safe]};
it('preserves the complete benchmark and exact safe bounds in an explicit, checksum-bound render subset',()=>{
 const before=structuredClone(record),r=renderableSubset(record,'d'.repeat(64))!;
 expect(record).toEqual(before);expect(r.originalCandidateCount).toBe(2);expect(r.evaluationDenominator).toBe(2);
 expect(r.originalReviewCount).toBe(1);expect(r.excludedProposalRanks).toEqual([1]);expect(r.decisions).toEqual([safe]);expect(r.decisions[0]!.proposal.rank).toBe(2);
 expect(r.subsetOfSha256).toBe('d'.repeat(64));expect(r.scope).toBe('renderable_subset_only');
});
it('never invents render times for flags or accepts inconsistent original evidence',()=>{
 expect(renderableSubset({...record,readyCount:0,reviewCount:1,decisions:[flagged]},'d'.repeat(64))).toBeNull();
 expect(()=>renderableSubset({...record,readyCount:2},'d'.repeat(64))).toThrow();
 expect(()=>renderableSubset({...record,decisions:[flagged,{...safe,start:19}]},'d'.repeat(64))).toThrow();
 expect(()=>renderableSubset(record,'invalid')).toThrow();
});
