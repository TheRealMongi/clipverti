import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterEach,it,expect} from 'vitest';
import {reservePilotSubmission} from './selection-pilot-budget.ts';

const folders:string[]=[];
afterEach(async()=>{for(const folder of folders.splice(0))await rm(folder,{recursive:true,force:true});});
async function fixture(){const folder=await mkdtemp(join(tmpdir(),'clipverti-pilot-'));folders.push(folder);
  return {folder,manifestSha256:'a'.repeat(64),requestSha256:'b'.repeat(64),responsePath:join(folder,'response.json'),
    limits:{maxCalls:2,ceilingNanodollars:750_000_000,perAttemptNanodollars:20_889_600}};}
it('retains reservations after restart and enforces the total call count',async()=>{
  const options=await fixture();expect((await reservePilotSubmission(options)).ordinal).toBe(1);
  expect((await reservePilotSubmission({...options,requestSha256:'c'.repeat(64)})).ordinal).toBe(2);
  await expect(reservePilotSubmission({...options,requestSha256:'d'.repeat(64)})).rejects.toThrow('allowance');
});
it('blocks an unknown-outcome replay without refunding its reservation',async()=>{
  const options=await fixture();await reservePilotSubmission(options);
  await expect(reservePilotSubmission(options)).rejects.toThrow('already reserved');
});
it('enforces exact integer-dollar bounds independently from the call cap',async()=>{
  const options=await fixture();options.limits.ceilingNanodollars=30_000_000;
  await reservePilotSubmission(options);
  await expect(reservePilotSubmission({...options,requestSha256:'c'.repeat(64)})).rejects.toThrow('allowance');
});
it('refuses to combine different pilot identities or tariffs',async()=>{
  const options=await fixture();await reservePilotSubmission(options);
  await expect(reservePilotSubmission({...options,manifestSha256:'f'.repeat(64),requestSha256:'c'.repeat(64)})).rejects.toThrow('different manifest');
  await expect(reservePilotSubmission({...options,limits:{...options.limits,perAttemptNanodollars:1},requestSha256:'c'.repeat(64)})).rejects.toThrow('tariff');
});
it('cannot exceed the reviewed maximum allowance through malformed limits',async()=>{
  const options=await fixture();
  await expect(reservePilotSubmission({...options,limits:{...options.limits,maxCalls:33}})).rejects.toThrow();
  await expect(reservePilotSubmission({...options,limits:{...options.limits,ceilingNanodollars:1_500_000_001}})).rejects.toThrow();
});
it('supports the current tariff while still enforcing each manifest ceiling',async()=>{
  const options=await fixture();
  const limits={maxCalls:32,ceilingNanodollars:1_500_000_000,perAttemptNanodollars:44_707_840};
  expect((await reservePilotSubmission({...options,limits})).reservedNanodollars).toBe(44_707_840);
  const old=await fixture();
  const oldLimits={maxCalls:32,ceilingNanodollars:750_000_000,perAttemptNanodollars:700_000_000};
  await reservePilotSubmission({...old,limits:oldLimits});
  await expect(reservePilotSubmission({...old,requestSha256:'c'.repeat(64),limits:oldLimits})).rejects.toThrow('allowance');
});
