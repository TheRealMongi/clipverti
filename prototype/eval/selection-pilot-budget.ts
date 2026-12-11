import {mkdir,readFile,readdir,rmdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {z} from 'zod';
import {publishTranscript} from '../stages/transcript-corpus.ts';

const hash=z.string().regex(/^[a-f0-9]{64}$/);
const count=z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const limitSchema=z.object({maxCalls:count.max(32),ceilingNanodollars:count.max(1_500_000_000),
  perAttemptNanodollars:count}).strict();
const reservationSchema=z.object({schemaVersion:z.literal(1),manifestSha256:hash,requestSha256:hash,
  responsePath:z.string(),ordinal:count,reservedNanodollars:count}).strict();

/** Reserve worst-case model capacity, including errors and unknown outcomes. Never refund a reservation automatically. */
export async function reservePilotSubmission(options:{folder:string;manifestSha256:string;requestSha256:string;
  responsePath:string;limits:z.infer<typeof limitSchema>}) {
  const limits=limitSchema.parse(options.limits);hash.parse(options.manifestSha256);hash.parse(options.requestSha256);
  const folder=resolve(options.folder);await mkdir(folder,{recursive:true,mode:0o700});
  const lock=resolve(folder,'.lock');
  try{await mkdir(lock,{mode:0o700});}catch{throw Error('Pilot budget is locked. Inspect the running pilot before recovery.');}
  try{
    const rows=[];
    for(const name of (await readdir(folder)).filter(name=>/^reservation-\d+\.json$/.test(name))){
      const row=reservationSchema.parse(JSON.parse(await readFile(resolve(folder,name),'utf8')));
      if(row.manifestSha256!==options.manifestSha256||row.reservedNanodollars!==limits.perAttemptNanodollars)
        throw Error('Pilot ledger belongs to a different manifest or tariff.');
      rows.push(row);
    }
    if(rows.some(row=>row.requestSha256===options.requestSha256))throw Error('Pilot request already reserved. Inspect its saved outcome; automatic resubmission is disabled.');
    if(new Set(rows.map(row=>row.ordinal)).size!==rows.length||rows.some(row=>row.ordinal>rows.length))throw Error('Pilot ledger sequence is inconsistent.');
    const used=rows.reduce((sum,row)=>sum+BigInt(row.reservedNanodollars),0n);
    if(rows.length>=limits.maxCalls||used+BigInt(limits.perAttemptNanodollars)>BigInt(limits.ceilingNanodollars))
      throw Error('Pilot call or cost allowance exhausted. No request submitted.');
    const value={schemaVersion:1,manifestSha256:options.manifestSha256,requestSha256:options.requestSha256,
      responsePath:resolve(options.responsePath),ordinal:rows.length+1,reservedNanodollars:limits.perAttemptNanodollars};
    await publishTranscript(resolve(folder,`reservation-${value.ordinal}.json`),value);
    return value;
  }finally{await rmdir(lock);}
}
