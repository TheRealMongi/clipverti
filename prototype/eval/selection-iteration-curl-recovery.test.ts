import {it,expect} from 'vitest';
import {curlInheritedAllowance} from './selection-iteration-curl-recovery.ts';
const base='a'.repeat(64),previous='b'.repeat(64);
const rows=[...Array.from({length:7},(_,i)=>({manifestSha256:base,ordinal:i+1,requestSha256:String(i+1).repeat(64),responsePath:'old',reservedNanodollars:20_889_600})),
  {manifestSha256:previous,ordinal:1,requestSha256:'7'.repeat(64),responsePath:'replay',reservedNanodollars:20_889_600},
  {manifestSha256:previous,ordinal:2,requestSha256:'8'.repeat(64),responsePath:'unknown2',reservedNanodollars:20_889_600}];
it('inherits both unknown charges and the charged explicit replay without merging duplicate bodies',()=>{
  expect(curlInheritedAllowance(rows,base,previous)).toEqual({priorCalls:9,priorReservedNanodollars:188_006_400,
    maxAdditionalCalls:23,additionalCeilingNanodollars:561_993_600});
  expect(188_006_400+23*20_889_600).toBe(668_467_200);
});
it('cannot drop unknowns, refund attempts or substitute an unproven duplicate',()=>{
  expect(()=>curlInheritedAllowance(rows.slice(0,8),base,previous)).toThrow();
  for(const patch of [{reservedNanodollars:0},{manifestSha256:base},{ordinal:2},{requestSha256:'9'.repeat(64)}])
    expect(()=>curlInheritedAllowance([...rows.slice(0,7),{...rows[7],...patch},rows[8]],base,previous)).toThrow();
});
