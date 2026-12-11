import {createHash} from 'node:crypto';
import {mkdir,readFile,readdir,rmdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {selectSections} from '../stages/selection-sections.ts';
import {selectClips,requestBody} from '../stages/selection-request.ts';
import {verifyUnknownOutcomeRetry,type UnknownOutcomeRetry} from '../stages/selection-rate.ts';
import {publishTranscript} from '../stages/transcript-corpus.ts';
import {validatePilotApproval} from './selection-iteration-pilot.ts';
import {reservePilotSubmission} from './selection-pilot-budget.ts';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const baseDir=resolve(root,'prototype/eval/iteration-01'),recoveryDir=resolve(baseDir,'recovery');
const hash=z.string().regex(/^[a-f0-9]{64}$/),ref=z.object({path:z.string(),sha256:hash}).strict();
const sha=(bytes:Uint8Array|string)=>createHash('sha256').update(bytes).digest('hex');
async function json(path:string):Promise<unknown>{return JSON.parse(await readFile(path,'utf8'));}
async function reference(path:string){const absolute=resolve(path);return {path:absolute,sha256:sha(await readFile(absolute))};}
async function verified(value:z.infer<typeof ref>){const bytes=await readFile(value.path);if(sha(bytes)!==value.sha256)throw Error('Recovery evidence changed. Stop before submitting.');return bytes;}
const baseSchema=z.object({sourceSha256:hash,transcript:ref,analysis:ref,transcriptIndex:ref,analysisIndex:ref,
  pipelineConfig:ref,plan:ref,tariff:ref,permissionEvidence:ref,corpusManifest:ref,implementations:z.array(ref),requests:z.array(ref),
  maxCalls:z.literal(32),ceilingNanodollars:z.literal(750_000_000),perAttemptNanodollars:z.literal(20_889_600)}).passthrough();
const replaySchema=z.object({requestSha256:hash,originalIntentPath:z.string(),originalIntentSha256:hash,
  originalResponsePath:z.string(),originalManifestSha256:hash}).passthrough();
const manifestSchema=z.object({schemaVersion:z.literal(1),stage:z.literal('selection_iteration_recovery'),
  originalManifest:ref,originalApproval:ref,checkpoint:ref,baseArchives:ref,replayApproval:ref,
  priorReservations:z.array(ref).length(7),priorResponses:z.array(ref).length(6),implementations:z.array(ref).min(1),
  plan:ref,requests:z.array(ref).length(11),outputDir:z.string(),maxAdditionalCalls:z.literal(25),
  additionalCeilingNanodollars:z.literal(603_772_800),perAttemptNanodollars:z.literal(20_889_600)}).strict();

export function inheritedPilotAllowance(value:unknown,originalManifestSha256:string){
  const rows=z.array(z.object({manifestSha256:z.literal(hash.parse(originalManifestSha256)),requestSha256:hash,
    ordinal:z.number().int().min(1).max(7),reservedNanodollars:z.literal(20_889_600)}).passthrough()).length(7).parse(value);
  if(new Set(rows.map(row=>row.ordinal)).size!==7||new Set(rows.map(row=>row.requestSha256)).size!==7)
    throw Error('Inherited pilot reservations are duplicated.');
  const used=rows.reduce((sum,row)=>sum+row.reservedNanodollars,0);
  return {priorCalls:rows.length,priorReservedNanodollars:used,maxAdditionalCalls:32-rows.length,
    additionalCeilingNanodollars:750_000_000-used};
}

async function loadBase(originalManifest:z.infer<typeof ref>,originalApproval:z.infer<typeof ref>,archivesRef:z.infer<typeof ref>){
  const base=baseSchema.parse(JSON.parse((await verified(originalManifest)).toString()));
  validatePilotApproval(JSON.parse((await verified(originalApproval)).toString()),originalManifest.sha256);
  for(const r of [base.transcript,base.analysis,base.transcriptIndex,base.analysisIndex,base.pipelineConfig,base.plan,
    base.tariff,base.permissionEvidence,base.corpusManifest,...base.requests])await verified(r);
  const archives=z.array(z.object({originalPath:z.string(),sha256:hash,archivePath:z.string()}).strict())
    .parse(JSON.parse((await verified(archivesRef)).toString()));
  for(const r of base.implementations){
    const archived=archives.find(a=>resolve(a.originalPath)===resolve(r.path)&&a.sha256===r.sha256);
    await verified(archived?{path:resolve(root,archived.archivePath),sha256:archived.sha256}:r);
  }
  return base;
}
async function replayProof(approvalRef:z.infer<typeof ref>,baseSha:string):Promise<UnknownOutcomeRetry>{
  const approval=replaySchema.parse(JSON.parse((await verified(approvalRef)).toString()));
  if(approval.originalManifestSha256!==baseSha)throw Error('Replay authority belongs to another original pilot.');
  const proof={requestSha256:approval.requestSha256,intentPath:approval.originalIntentPath,intentSha256:approval.originalIntentSha256,
    originalResponsePath:approval.originalResponsePath,approvalPath:approvalRef.path,approvalSha256:approvalRef.sha256};
  await verifyUnknownOutcomeRetry(proof,proof.requestSha256,resolve(recoveryDir,'distinct-response-placeholder.json'));
  return proof;
}
export {loadBase,replayProof,reference,verified};

export async function prepareRecovery(){
  const originalManifest=await reference(resolve(baseDir,'manifest-e0c79d4ebdb3d496bba7b038c768101e99b29a5957225ac4b26802916867aad6.json'));
  const originalApproval=await reference(resolve(baseDir,'owner-approval.json'));
  const baseArchives=await reference(resolve(recoveryDir,'base-code-references.json'));
  const base=await loadBase(originalManifest,originalApproval,baseArchives);
  const checkpoint=await reference(resolve(baseDir,'interrupted-checkpoint.json'));
  const state=z.object({reservedAttempts:z.literal(7),completedSections:z.literal(6),
    knownResponses:z.array(z.object({responsePath:z.string(),responseSha256:hash}).passthrough()).length(6)}).passthrough()
    .parse(JSON.parse((await verified(checkpoint)).toString()));
  const priorFolder=resolve(baseDir,`run-${originalManifest.sha256}`,'budget'),priorReservations=[];
  for(const name of (await readdir(priorFolder)).filter(n=>/^reservation-\d+\.json$/.test(n)).sort())
    priorReservations.push(await reference(resolve(priorFolder,name)));
  const priorRows=[];for(const r of priorReservations)priorRows.push(JSON.parse((await verified(r)).toString()));
  const allowance=inheritedPilotAllowance(priorRows,originalManifest.sha256);
  const priorResponses=state.knownResponses.map(row=>({path:row.responsePath,sha256:row.responseSha256}));
  for(const r of priorResponses)await verified(r);
  const replayApproval=await reference(resolve(recoveryDir,'replay-approval.json')),proof=await replayProof(replayApproval,originalManifest.sha256);
  const outputDir=resolve(root,'prototype/outputs/selection/iteration-01-recovery');
  const prepared=await selectSections({transcriptPath:base.transcript.path,analysisPath:base.analysis.path,outputDir,
    dryRun:true,profile:'context-v2',disableFallback:true,unknownOutcomeRetry:proof});
  if(prepared.status!=='prepared')throw Error('Recovery preparation must remain offline.');
  const plan=z.object({windows:z.array(z.object({start:z.number(),end:z.number()}).passthrough()).length(11)}).passthrough().parse(await json(prepared.path));
  const requests=[];
  for(const [i,window] of plan.windows.entries()){
    const r=await selectClips({transcriptPath:base.transcript.path,analysisPath:base.analysis.path,
      outputDir:resolve(dirname(prepared.path),'requests'),count:3,window:{start:window.start,end:window.end},
      dryRun:true,profile:'context-v2',disableFallback:true,unknownOutcomeRetry:proof});
    if(r.status!=='prepared')throw Error('Expected offline recovery request.');
    const value=await reference(resolve(r.folder,'request.json'));requests.push(value);
    const next=z.object({identity:z.object({requestSha256:hash}).passthrough()}).passthrough().parse(await json(value.path));
    const old=z.object({identity:z.object({requestSha256:hash}).passthrough()}).passthrough().parse(await json(base.requests[i]!.path));
    if(next.identity.requestSha256!==old.identity.requestSha256)throw Error('Recovery changed a prepared section payload.');
  }
  const implementations=[];
  for(const r of base.implementations)implementations.push(await reference(r.path));
  implementations.push(await reference(fileURLToPath(import.meta.url)));
  const manifest=manifestSchema.parse({schemaVersion:1,stage:'selection_iteration_recovery',originalManifest,originalApproval,
    checkpoint,baseArchives,replayApproval,priorReservations,priorResponses,implementations,plan:await reference(prepared.path),requests,
    outputDir,maxAdditionalCalls:allowance.maxAdditionalCalls,additionalCeilingNanodollars:allowance.additionalCeilingNanodollars,
    perAttemptNanodollars:20_889_600});
  await mkdir(recoveryDir,{recursive:true,mode:0o700});const path=resolve(recoveryDir,`manifest-${sha(JSON.stringify(manifest))}.json`);
  await publishTranscript(path,manifest);return {path,sha256:sha(await readFile(path)),...allowance};
}

export async function runRecovery(manifestPath:string,executionApprovalPath:string){
  const bytes=await readFile(manifestPath),manifestSha256=sha(bytes);
  z.object({approved:z.literal(true),approvedBy:z.literal('owner'),approvedAt:z.iso.datetime(),manifestSha256:z.literal(manifestSha256),
    originalManifestSha256:z.literal('bf1f6285d8cfe2788a38cbebb26095da2e154fb60cd0b53d7a7e44443053dc13'),
    maxAdditionalCalls:z.literal(25),additionalCeilingNanodollars:z.literal(603_772_800),maxUncertainReplays:z.literal(1)
  }).strict().parse(await json(executionApprovalPath));
  const manifest=manifestSchema.parse(JSON.parse(bytes.toString())),base=await loadBase(manifest.originalManifest,manifest.originalApproval,manifest.baseArchives);
  for(const r of [manifest.checkpoint,manifest.plan,...manifest.priorReservations,...manifest.priorResponses,...manifest.implementations,...manifest.requests])await verified(r);
  const priorRows=[];for(const r of manifest.priorReservations)priorRows.push(JSON.parse((await verified(r)).toString()));
  const allowance=inheritedPilotAllowance(priorRows,manifest.originalManifest.sha256);
  if(allowance.maxAdditionalCalls!==manifest.maxAdditionalCalls||allowance.additionalCeilingNanodollars!==manifest.additionalCeilingNanodollars)
    throw Error('Recovery cannot reset the original allowance.');
  const knownRequests=new Set(priorRows.slice(0,6).map(row=>z.object({requestSha256:hash}).passthrough().parse(row).requestSha256));
  const proof=await replayProof(manifest.replayApproval,manifest.originalManifest.sha256);
  const folder=resolve(recoveryDir,`run-${manifestSha256}`);await mkdir(folder,{recursive:true,mode:0o700});
  const lock=resolve(folder,'.run-lock');try{await mkdir(lock,{mode:0o700});}catch{throw Error('Recovery is locked; inspect its running process.');}
  try{
    const result=await selectSections({transcriptPath:base.transcript.path,analysisPath:base.analysis.path,outputDir:manifest.outputDir,
      profile:'context-v2',disableFallback:true,unknownOutcomeRetry:proof,beforeSubmit:async submission=>{
        if(submission.provider!=='groq'||sha(JSON.stringify(submission.body))!==submission.requestSha256
          ||JSON.stringify(requestBody(submission.body.messages))!==JSON.stringify(submission.body))throw Error('Recovery request/model differs.');
        z.object({inputId:z.literal('ADDED-10')}).passthrough().parse(JSON.parse(submission.body.messages[1]!.content));
        if(knownRequests.has(submission.requestSha256))throw Error('A successful original section must be reused, not submitted again.');
        for(const r of [...manifest.priorReservations,base.transcript,base.analysis])await verified(r);
        const reservation=await reservePilotSubmission({folder:resolve(folder,'budget'),manifestSha256,requestSha256:submission.requestSha256,
          responsePath:submission.responsePath,limits:{maxCalls:manifest.maxAdditionalCalls,
            ceilingNanodollars:manifest.additionalCeilingNanodollars,perAttemptNanodollars:manifest.perAttemptNanodollars}});
        process.stderr.write(`Recovery reserved cumulative call ${7+reservation.ordinal}/32; original unknown reserve remains held.\n`);
      }});
    await publishTranscript(resolve(folder,`outcome-${sha(JSON.stringify(result))}.json`),result);return result;
  }finally{await rmdir(lock);}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const [mode,path,approval]=process.argv.slice(2);
    if(mode==='--prepare'&&process.argv.length===3)console.log(JSON.stringify(await prepareRecovery()));
    else if(mode==='--run'&&path&&approval&&process.argv.length===5)console.log(JSON.stringify(await runRecovery(resolve(path),resolve(approval))));
    else throw Error('Usage: node eval/selection-iteration-recovery.ts --prepare | --run MANIFEST APPROVAL');
  }catch(error){console.error(error instanceof Error?error.message:'Recovery stopped; inspect evidence before another replay.');process.exitCode=1;}
}
