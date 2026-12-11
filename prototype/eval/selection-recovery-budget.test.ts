import {afterEach,expect,it} from 'vitest';
import {mkdtemp,writeFile,rm,mkdir,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {checksum} from '../stages/transcription-input.ts';
import {remainingRecoveryBudget,reserveRecoverySubmission} from './selection-recovery-budget.ts';
const folders:string[]=[];
afterEach(async()=>{for(const f of folders.splice(0))await rm(f,{recursive:true,force:true});});
async function fixture(){
  const dir=await mkdtemp(join(tmpdir(),'clipverti-recovery-budget-'));folders.push(dir);
  const parentFolder=join(dir,'parent');await mkdir(parentFolder);
  const refs=[];
  for(let i=1;i<=22;i++){
    const path=join(parentFolder,`reservation-${i}.json`);
    await writeFile(path,JSON.stringify({schemaVersion:1,manifestSha256:'a'.repeat(64),requestSha256:i.toString(16).padStart(64,'0'),
      responsePath:`response-${i}`,ordinal:i,reservedNanodollars:44707840}));refs.push({path,sha256:await checksum(path)});
  }
  return {dir,scope:{parentFolder,parentManifestSha256:'a'.repeat(64),parentReservations:refs,maxCombinedCalls:32,
    combinedCeilingNanodollars:1500000000,perAttemptNanodollars:44707840}};
}
it('retains all 22 prior attempts and refuses an eleventh recovery call',async()=>{
  const f=await fixture();expect(await remainingRecoveryBudget(f.scope)).toMatchObject({maxCalls:10,parentUsedCalls:22,parentReservedNanodollars:983572480});
  const options={folder:join(f.dir,'child'),manifestSha256:'b'.repeat(64),responsePath:join(f.dir,'response')};
  for(let i=100;i<110;i++)await reserveRecoverySubmission(f.scope,{...options,requestSha256:i.toString(16).padStart(64,'0')});
  await expect(reserveRecoverySubmission(f.scope,{...options,requestSha256:'f'.repeat(64)})).rejects.toThrow('exhausted');
  expect((await readdir(options.folder)).filter(n=>n.startsWith('reservation-'))).toHaveLength(10);
});
it('refuses changed parent bytes, extra reservations, and reset identities',async()=>{
  const f=await fixture();await writeFile(f.scope.parentReservations[0]!.path,'changed');
  await expect(remainingRecoveryBudget(f.scope)).rejects.toThrow('changed');
  const second=await fixture();await writeFile(join(second.scope.parentFolder,'reservation-23.json'),'{}');
  await expect(remainingRecoveryBudget(second.scope)).rejects.toThrow('ledger changed');
  const third=await fixture();await expect(remainingRecoveryBudget({...third.scope,parentManifestSha256:'c'.repeat(64)})).rejects.toThrow('manifest');
});
it('enforces cost before call limit and one concurrent claim per request',async()=>{
  const f=await fixture();const tight={...f.scope,combinedCeilingNanodollars:983572480+44707840};
  expect(await remainingRecoveryBudget(tight)).toMatchObject({maxCalls:1});
  const options={folder:join(f.dir,'tight'),manifestSha256:'b'.repeat(64),requestSha256:'e'.repeat(64),responsePath:join(f.dir,'response')};
  const results=await Promise.allSettled([reserveRecoverySubmission(tight,options),reserveRecoverySubmission(tight,options)]);
  expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
  await expect(reserveRecoverySubmission(tight,{...options,requestSha256:'f'.repeat(64)})).rejects.toThrow('exhausted');
});
