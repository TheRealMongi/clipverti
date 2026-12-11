import {it,expect} from 'vitest';
import {inheritedPilotAllowance} from './selection-iteration-recovery.ts';
const sha='a'.repeat(64);
const rows=Array.from({length:7},(_,i)=>({manifestSha256:sha,requestSha256:(i+1).toString().repeat(64),ordinal:i+1,reservedNanodollars:20_889_600}));
it('retains all seven reservations including the unknown attempt',()=>{
  expect(inheritedPilotAllowance(rows,sha)).toEqual({priorCalls:7,priorReservedNanodollars:146_227_200,
    maxAdditionalCalls:25,additionalCeilingNanodollars:603_772_800});
  expect(146_227_200+25*20_889_600).toBe(668_467_200);
});
it('rejects missing, refunded, duplicated or foreign inherited charges',()=>{
  expect(()=>inheritedPilotAllowance(rows.slice(0,6),sha)).toThrow();
  for(const patch of [{reservedNanodollars:0},{manifestSha256:'b'.repeat(64)},{ordinal:2},{requestSha256:'2'.repeat(64)}]){
    expect(()=>inheritedPilotAllowance([{...rows[0],...patch},...rows.slice(1)],sha)).toThrow();
  }
});
