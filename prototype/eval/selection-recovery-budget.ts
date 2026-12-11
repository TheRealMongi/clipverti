import {readFile,readdir} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
import {z} from 'zod';
import {checksum} from '../stages/transcription-input.ts';
import {reservePilotSubmission} from './selection-pilot-budget.ts';

const hash=z.string().regex(/^[a-f0-9]{64}$/);
const ref=z.object({path:z.string(),sha256:hash}).strict();
export const recoveryBudgetSchema=z.object({parentFolder:z.string(),parentManifestSha256:hash,
  parentReservations:z.array(ref).min(1),maxCombinedCalls:z.number().int().min(1).max(32),
  combinedCeilingNanodollars:z.number().int().positive().max(1_500_000_000),
  perAttemptNanodollars:z.number().int().positive()}).strict();
const row=z.object({schemaVersion:z.literal(1),manifestSha256:hash,requestSha256:hash,responsePath:z.string(),
  ordinal:z.number().int().positive(),reservedNanodollars:z.number().int().positive()}).strict();

/** Frozen parent ledger stays charged against the recovery, including uncertain/rejected calls. */
export async function remainingRecoveryBudget(value:unknown){
  const scope=recoveryBudgetSchema.parse(value),folder=resolve(scope.parentFolder);
  const files=(await readdir(folder)).filter(n=>/^reservation-\d+\.json$/.test(n)).sort();
  const expected=scope.parentReservations.map(r=>basename(r.path)).sort();
  if(new Set(expected).size!==expected.length||JSON.stringify(files)!==JSON.stringify(expected))
    throw Error('Parent attempt ledger changed; recovery allowance cannot be reset.');
  const rows=[];
  for(const r of scope.parentReservations){
    if(resolve(r.path)!==resolve(folder,basename(r.path))||await checksum(r.path)!==r.sha256)
      throw Error('Parent reservation evidence changed.');
    const saved=row.parse(JSON.parse(await readFile(r.path,'utf8')));
    if(saved.manifestSha256!==scope.parentManifestSha256||saved.reservedNanodollars!==scope.perAttemptNanodollars)
      throw Error('Parent ledger manifest or tariff differs.');
    rows.push(saved);
  }
  if(new Set(rows.map(r=>r.ordinal)).size!==rows.length||rows.some(r=>r.ordinal>rows.length)
    ||new Set(rows.map(r=>r.requestSha256)).size!==rows.length)throw Error('Parent ledger sequence or request identities differ.');
  const used=rows.reduce((sum,r)=>sum+BigInt(r.reservedNanodollars),0n);
  const remaining=BigInt(scope.combinedCeilingNanodollars)-used;
  const maxCalls=Math.min(scope.maxCombinedCalls-rows.length,Number(remaining/BigInt(scope.perAttemptNanodollars)));
  if(maxCalls<1||remaining<1n)throw Error('Combined recovery allowance exhausted.');
  return {maxCalls,ceilingNanodollars:Number(remaining),perAttemptNanodollars:scope.perAttemptNanodollars,
    parentUsedCalls:rows.length,parentReservedNanodollars:Number(used)};
}

export async function reserveRecoverySubmission(value:unknown,options:{folder:string;manifestSha256:string;
  requestSha256:string;responsePath:string}){
  const limits=await remainingRecoveryBudget(value);
  return reservePilotSubmission({...options,limits:{maxCalls:limits.maxCalls,
    ceilingNanodollars:limits.ceilingNanodollars,perAttemptNanodollars:limits.perAttemptNanodollars}});
}
