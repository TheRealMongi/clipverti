import {createHash} from 'node:crypto';
import {mkdir,readFile,readdir,rmdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {selectSections} from '../stages/selection-sections.ts';
import {selectClips,requestBody} from '../stages/selection-request.ts';
import {publishTranscript} from '../stages/transcript-corpus.ts';
import {reservePilotSubmission} from './selection-pilot-budget.ts';
import {loadBase,replayProof,reference,verified} from './selection-iteration-recovery.ts';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..'),baseDir=resolve(root,'prototype/eval/iteration-01');
const folder=resolve(baseDir,'curl-recovery');
const hash=z.string().regex(/^[a-f0-9]{64}$/),ref=z.object({path:z.string(),sha256:hash}).strict();
const sha=(bytes:Uint8Array|string)=>createHash('sha256').update(bytes).digest('hex');
async function json(path:string):Promise<unknown>{return JSON.parse(await readFile(path,'utf8'));}
const previousSchema=z.object({originalManifest:ref,originalApproval:ref,baseArchives:ref,replayApproval:ref,
  priorReservations:z.array(ref).length(7),implementations:z.array(ref)}).passthrough();
const rowSchema=z.object({manifestSha256:hash,ordinal:z.number().int().positive(),requestSha256:hash,
  responsePath:z.string(),reservedNanodollars:z.literal(20_889_600)}).passthrough();
const manifestSchema=z.object({schemaVersion:z.literal(1),stage:z.literal('selection_iteration_curl_recovery'),
  previousManifest:ref,checkpoint:ref,transitionArchives:ref,newReplayApproval:ref,priorReservations:z.array(ref).length(9),
  priorResponses:z.array(ref).length(7),implementations:z.array(ref).min(1),plan:ref,requests:z.array(ref).length(11),
  outputDir:z.string(),maxAdditionalCalls:z.literal(23),additionalCeilingNanodollars:z.literal(561_993_600),
  perAttemptNanodollars:z.literal(20_889_600),transportMode:z.literal('curl')}).strict();

export function curlInheritedAllowance(value:unknown,baseSha:string,previousSha:string){
  const rows=z.array(rowSchema).length(9).parse(value);
  for(const [i,row]of rows.entries()){
    if(row.manifestSha256!==(i<7?baseSha:previousSha)||row.ordinal!==(i<7?i+1:i-6))throw Error('Cumulative recovery ledger order or identity differs.');
  }
  if(new Set(rows.slice(0,7).map(r=>r.requestSha256)).size!==7||rows[7]!.requestSha256!==rows[6]!.requestSha256
    ||rows.slice(0,8).some(r=>r.requestSha256===rows[8]!.requestSha256))throw Error('Replay provenance or new unknown identity differs.');
  return {priorCalls:9,priorReservedNanodollars:188_006_400,maxAdditionalCalls:23,additionalCeilingNanodollars:561_993_600};
}

async function previousState(previousRef:z.infer<typeof ref>,archivesRef:z.infer<typeof ref>){
  const previous=previousSchema.parse(JSON.parse((await verified(previousRef)).toString()));
  const base=await loadBase(previous.originalManifest,previous.originalApproval,previous.baseArchives);
  const archives=z.array(z.object({originalPath:z.string(),sha256:hash,archivePath:z.string()}).strict())
    .parse(JSON.parse((await verified(archivesRef)).toString()));
  for(const r of previous.implementations){
    const archived=archives.find(a=>a.originalPath===r.path&&a.sha256===r.sha256);
    await verified(archived?{path:archived.archivePath,sha256:archived.sha256}:r);
  }
  await replayProof(previous.replayApproval,previous.originalManifest.sha256);
  return {previous,base};
}

export async function prepareCurlRecovery(){
  const previousManifest=await reference(resolve(baseDir,'recovery/manifest-302b124111b4da442cdfd3dcab494880c0ccd5edc5a084e6abe5ce5ac659f124.json'));
  const transitionArchives=await reference(resolve(baseDir,'recovery/curl-transition-code-references.json'));
  const {previous,base}=await previousState(previousManifest,transitionArchives);
  const checkpoint=await reference(resolve(baseDir,'recovery/second-interrupted-checkpoint.json'));
  z.object({cumulativeReservedAttempts:z.literal(9),completedSections:z.literal(7),unknownOutcomes:z.literal(2)}).passthrough()
    .parse(JSON.parse((await verified(checkpoint)).toString()));
  const priorReservations=[...previous.priorReservations];
  const previousBudget=resolve(dirname(previousManifest.path),`run-${previousManifest.sha256}`,'budget');
  for(const name of (await readdir(previousBudget)).filter(n=>/^reservation-\d+\.json$/.test(n)).sort())priorReservations.push(await reference(resolve(previousBudget,name)));
  const rows=[];for(const r of priorReservations)rows.push(JSON.parse((await verified(r)).toString()));
  const allowance=curlInheritedAllowance(rows,previous.originalManifest.sha256,previousManifest.sha256),parsed=rows.map(row=>rowSchema.parse(row));
  const priorResponses=[];
  for(const [i,row]of parsed.entries()){
    if(i===6||i===8){try{await readFile(row.responsePath);throw Error('Unknown response arrived; reconcile before replay.');}
      catch(error){if(!(error instanceof Error&&'code'in error&&error.code==='ENOENT'))throw error;}continue;}
    const r=await reference(row.responsePath),saved=z.object({requestSha256:z.literal(row.requestSha256),status:z.literal(200),text:z.string(),responseSha256:hash}).passthrough()
      .parse(JSON.parse((await verified(r)).toString()));
    if(sha(saved.text)!==saved.responseSha256)throw Error('Inherited response text changed.');priorResponses.push(r);
  }
  const newReplayApproval=await reference(resolve(folder,'replay-approval.json'));
  const proof=await replayProof(newReplayApproval,previous.originalManifest.sha256);
  if(proof.requestSha256!==parsed[8]!.requestSha256||proof.originalResponsePath!==parsed[8]!.responsePath)throw Error('New replay does not match section 8.');
  const outputDir=resolve(root,'prototype/outputs/selection/iteration-01-curl');
  const prepared=await selectSections({transcriptPath:base.transcript.path,analysisPath:base.analysis.path,outputDir,
    profile:'context-v2',dryRun:true,disableFallback:true,groqTransportMode:'curl',unknownOutcomeRetry:proof});
  if(prepared.status!=='prepared')throw Error('Expected offline curl preparation.');
  const plan=z.object({windows:z.array(z.object({start:z.number(),end:z.number()}).passthrough()).length(11)}).passthrough().parse(await json(prepared.path));
  const requests=[];
  for(const [i,window]of plan.windows.entries()){
    const result=await selectClips({transcriptPath:base.transcript.path,analysisPath:base.analysis.path,outputDir:resolve(dirname(prepared.path),'requests'),
      count:3,window:{start:window.start,end:window.end},profile:'context-v2',dryRun:true,disableFallback:true,groqTransportMode:'curl',unknownOutcomeRetry:proof});
    if(result.status!=='prepared')throw Error('Expected offline section request.');
    const r=await reference(resolve(result.folder,'request.json'));requests.push(r);
    const next=z.object({body:z.unknown()}).passthrough().parse(await json(r.path));
    const old=z.object({body:z.unknown()}).passthrough().parse(await json(base.requests[i]!.path));
    if(JSON.stringify(next.body)!==JSON.stringify(old.body))throw Error('Curl recovery changed a model payload.');
  }
  const implementations=[];for(const r of previous.implementations)implementations.push(await reference(r.path));
  implementations.push(await reference(resolve(root,'prototype/stages/groq-curl.ts')),await reference(fileURLToPath(import.meta.url)));
  const manifest=manifestSchema.parse({schemaVersion:1,stage:'selection_iteration_curl_recovery',previousManifest,checkpoint,transitionArchives,
    newReplayApproval,priorReservations,priorResponses,implementations,plan:await reference(prepared.path),requests,outputDir,
    maxAdditionalCalls:allowance.maxAdditionalCalls,additionalCeilingNanodollars:allowance.additionalCeilingNanodollars,
    perAttemptNanodollars:20_889_600,transportMode:'curl'});
  await mkdir(folder,{recursive:true,mode:0o700});const path=resolve(folder,`manifest-${sha(JSON.stringify(manifest))}.json`);
  await publishTranscript(path,manifest);return {path,sha256:sha(await readFile(path)),...allowance};
}

export async function runCurlRecovery(path:string,approvalPath:string){
  const bytes=await readFile(path),manifestSha256=sha(bytes);
  z.object({approved:z.literal(true),approvedBy:z.literal('owner'),approvedAt:z.iso.datetime(),manifestSha256:z.literal(manifestSha256),
    maxAdditionalCalls:z.literal(23),additionalCeilingNanodollars:z.literal(561_993_600),maxUncertainReplays:z.literal(1),transport:z.literal('curl')
  }).strict().parse(await json(approvalPath));
  const manifest=manifestSchema.parse(JSON.parse(bytes.toString())),{previous,base}=await previousState(manifest.previousManifest,manifest.transitionArchives);
  for(const r of [manifest.checkpoint,manifest.plan,...manifest.priorReservations,...manifest.priorResponses,...manifest.implementations,...manifest.requests])await verified(r);
  const rows=[];for(const r of manifest.priorReservations)rows.push(JSON.parse((await verified(r)).toString()));
  const allowance=curlInheritedAllowance(rows,previous.originalManifest.sha256,manifest.previousManifest.sha256);
  if(allowance.maxAdditionalCalls!==manifest.maxAdditionalCalls||allowance.additionalCeilingNanodollars!==manifest.additionalCeilingNanodollars)throw Error('Curl recovery cannot reset the allowance.');
  const parsed=rows.map(row=>rowSchema.parse(row)),known=new Set(parsed.filter((_,i)=>i!==6&&i!==8).map(r=>r.requestSha256));
  const proof=await replayProof(manifest.newReplayApproval,previous.originalManifest.sha256);
  const run=resolve(folder,`run-${manifestSha256}`);await mkdir(run,{recursive:true,mode:0o700});
  const lock=resolve(run,'.run-lock');try{await mkdir(lock,{mode:0o700});}catch{throw Error('Curl recovery is locked; inspect the active process.');}
  try{
    const result=await selectSections({transcriptPath:base.transcript.path,analysisPath:base.analysis.path,outputDir:manifest.outputDir,
      profile:'context-v2',disableFallback:true,groqTransportMode:'curl',unknownOutcomeRetry:proof,beforeSubmit:async submission=>{
        if(submission.provider!=='groq'||sha(JSON.stringify(submission.body))!==submission.requestSha256
          ||JSON.stringify(requestBody(submission.body.messages))!==JSON.stringify(submission.body))throw Error('Curl request/model differs.');
        z.object({inputId:z.literal('ADDED-10')}).passthrough().parse(JSON.parse(submission.body.messages[1]!.content));
        if(known.has(submission.requestSha256))throw Error('A successful section must be reused, never submitted again.');
        for(const r of [...manifest.priorReservations,base.transcript,base.analysis])await verified(r);
        const reservation=await reservePilotSubmission({folder:resolve(run,'budget'),manifestSha256,requestSha256:submission.requestSha256,
          responsePath:submission.responsePath,limits:{maxCalls:manifest.maxAdditionalCalls,ceilingNanodollars:manifest.additionalCeilingNanodollars,perAttemptNanodollars:manifest.perAttemptNanodollars}});
        process.stderr.write(`Curl recovery reserved cumulative call ${9+reservation.ordinal}/32; both unknown reserves remain held.\n`);
      }});
    await publishTranscript(resolve(run,`outcome-${sha(JSON.stringify(result))}.json`),result);return result;
  }finally{await rmdir(lock);}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{const [mode,path,approval]=process.argv.slice(2);
    if(mode==='--prepare'&&process.argv.length===3)console.log(JSON.stringify(await prepareCurlRecovery()));
    else if(mode==='--run'&&path&&approval&&process.argv.length===5)console.log(JSON.stringify(await runCurlRecovery(resolve(path),resolve(approval))));
    else throw Error('Usage: node eval/selection-iteration-curl-recovery.ts --prepare | --run MANIFEST APPROVAL');
  }catch(error){console.error(error instanceof Error?error.message:'Curl recovery stopped; inspect saved evidence.');process.exitCode=1;}
}
