import {expect,it} from 'vitest';
import {createHash} from 'node:crypto';
import {canonicalNativeCuts,restoreNativeScoringPool} from './selection-saved-pool.ts';
const sha=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const cut={proposal:{hookLine:'A complete point',rank:3,end:40,start:10},endBoundary:{extra:'retained',allowedInterval:{max:41,min:40}},
  startBoundary:{allowedInterval:{max:10,min:9}},end:40,start:10,status:'snapped',reason:'preserved evidence'};

it('reproduces the original schema-ordered cut hash while retaining passthrough evidence',()=>{
  const canonical=[{status:'snapped',start:10,end:40,proposal:{start:10,end:40,hookLine:'A complete point',rank:1},
    startBoundary:{allowedInterval:{min:9,max:10}},endBoundary:{allowedInterval:{min:40,max:41},extra:'retained'},reason:'preserved evidence'}];
  expect(canonicalNativeCuts([cut])).toEqual(canonical);
  expect(sha(canonicalNativeCuts([cut]))).toBe(sha(canonical));
  expect(sha([cut])).not.toBe(sha(canonical));
  expect(cut.proposal.rank).toBe(3);
});
it('keeps altered values detectable and refuses malformed or non-snapped cuts',()=>{
  const before=sha(canonicalNativeCuts([cut]));
  expect(sha(canonicalNativeCuts([{...cut,end:41}]))).not.toBe(before);
  expect(()=>canonicalNativeCuts([{...cut,status:'needs_review'}])).toThrow();
  expect(()=>canonicalNativeCuts([{...cut,startBoundary:{}}])).toThrow();
  expect(()=>canonicalNativeCuts([])).toThrow();
  expect(()=>canonicalNativeCuts(Array.from({length:21},()=>cut))).toThrow();
});
it('rejects a saved manifest checksum mismatch before reconstructing or scanning anything',async()=>{
  await expect(restoreNativeScoringPool({manifest:{path:import.meta.filename,sha256:'0'.repeat(64)},
    sections:[{path:import.meta.filename,sha256:'0'.repeat(64)}],nativeEvidence:[{path:import.meta.filename,sha256:'0'.repeat(64)}],
    boundaryPlanning:{boundaryPreference:'measured_frame_room',preferredFrameGapSeconds:.034}})).rejects.toThrow('evidence changed');
});
