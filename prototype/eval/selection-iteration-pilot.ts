import {createHash} from 'node:crypto';
import {mkdir,readFile,rmdir} from 'node:fs/promises';
import {dirname,resolve,relative,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {selectCorpus} from '../stages/select-clips.ts';
import {selectSections} from '../stages/selection-sections.ts';
import {selectClips,requestBody} from '../stages/selection-request.ts';
import {publishTranscript} from '../stages/transcript-corpus.ts';
import {reservePilotSubmission} from './selection-pilot-budget.ts';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const ref=z.object({path:z.string().min(1),sha256:hash}).strict();
const windowSchema=z.object({start:z.number().finite().nonnegative(),end:z.number().finite().positive(),
  inputTokens:z.number().int().nonnegative().max(4800)}).strict();
const manifestSchema=z.object({schemaVersion:z.literal(1),stage:z.literal('selection_iteration_pilot'),
  profile:z.literal('context-v2'),inputId:z.literal('ADDED-10'),evaluationScope:z.string(),
  sourceSha256:hash,transcript:ref,analysis:ref,transcriptIndex:ref,analysisIndex:ref,pipelineConfig:ref,
  plan:ref,tariff:ref,implementations:z.array(ref).min(1),
  permissionEvidence:ref,corpusManifest:ref,outputDir:z.string(),
  sections:z.array(windowSchema).min(1),requests:z.array(ref).min(1),
  maxCalls:z.literal(32),ceilingNanodollars:z.literal(750_000_000),perAttemptNanodollars:z.literal(20_889_600),
  approvalRequired:z.literal(true)}).strict();
const tariffSchema=z.object({provider:z.literal('groq'),model:z.literal('openai/gpt-oss-120b'),
  contextWindowTokens:z.literal(131072),inputNanodollarsPerToken:z.literal(150),
  outputNanodollarsPerToken:z.literal(600)}).passthrough();
const sha=(bytes:Uint8Array|string)=>createHash('sha256').update(bytes).digest('hex');
async function reference(path:string){const absolute=resolve(path);return {path:absolute,sha256:sha(await readFile(absolute))};}
async function verified(value:z.infer<typeof ref>){const bytes=await readFile(value.path);if(sha(bytes)!==value.sha256)throw Error('Pilot evidence changed. Prepare a new manifest before approval.');return bytes;}
async function json(path:string):Promise<unknown>{return JSON.parse(await readFile(path,'utf8'));}

export function pilotIndexPaths(value:unknown,prototypeRoot=resolve(root,'prototype')){
  const config=z.object({schemaVersion:z.literal(1),transcriptIndexPath:z.string().min(1),
    analysisIndexPath:z.string().min(1)}).passthrough().parse(value);
  const indexPath=(path:string)=>{
    const absolute=resolve(prototypeRoot,path),local=relative(resolve(prototypeRoot,'outputs/transcripts'),absolute);
    if(isAbsolute(path)||local==='..'||local.startsWith(`..${sep}`)||isAbsolute(local)||!absolute.endsWith('.json'))
      throw Error('Pilot indexes must be JSON files inside prototype outputs/transcripts.');
    return absolute;
  };
  // Owner selection overrides are intentionally not consumed by this model-only pilot.
  return {transcriptIndex:indexPath(config.transcriptIndexPath),analysisIndex:indexPath(config.analysisIndexPath)};
}

export function validatePilotApproval(value:unknown,manifestSha256:string){
  return z.object({approved:z.literal(true),approvedBy:z.literal('owner'),approvedAt:z.iso.datetime(),
    manifestSha256:z.literal(hash.parse(manifestSha256)),provider:z.literal('groq'),
    maxCalls:z.literal(32),ceilingNanodollars:z.literal(750_000_000)}).strict().parse(value);
}

/** Offline preparation uses only reviewed artifacts and the local tokenizer. No key or transport is used. */
export async function prepareIterationPilot(){
  const pipelineConfig=await reference(resolve(root,'prototype/run-config.json'));
  const {transcriptIndex,analysisIndex}=pilotIndexPaths(JSON.parse((await verified(pipelineConfig)).toString()));
  // Reuse the corpus permission/index/source checks, with preparation forced on.
  await selectCorpus(transcriptIndex,analysisIndex,{dryRun:true,selectedId:'ADDED-10',profile:'context-v2'});
  const indexSchema=z.object({entries:z.array(z.object({inputId:z.string(),path:z.string(),sha256:hash}).passthrough())}).passthrough();
  const transcriptEntry=indexSchema.parse(await json(transcriptIndex)).entries.find(e=>e.inputId==='ADDED-10');
  const analysisEntry=indexSchema.parse(await json(analysisIndex)).entries.find(e=>e.inputId==='ADDED-10');
  if(!transcriptEntry||!analysisEntry)throw Error('Approved lecture artifacts are missing.');
  const transcriptRef=await reference(transcriptEntry.path),analysisRef=await reference(analysisEntry.path);
  if(transcriptRef.sha256!==transcriptEntry.sha256||analysisRef.sha256!==analysisEntry.sha256)throw Error('Lecture index checksum differs.');
  const outputDir=resolve(root,'prototype/outputs/selection/iteration-01');
  const prepared=await selectSections({transcriptPath:transcriptRef.path,analysisPath:analysisRef.path,outputDir,
    dryRun:true,profile:'context-v2',disableFallback:true});
  if(prepared.status!=='prepared')throw Error('Pilot preparation unexpectedly attempted live work.');
  const plan=z.object({sourceSha256:hash,windows:z.array(windowSchema)}).passthrough().parse(await json(prepared.path));
  const requests=[];
  for(const window of plan.windows){
    const result=await selectClips({transcriptPath:transcriptRef.path,analysisPath:analysisRef.path,
      outputDir:resolve(dirname(prepared.path),'requests'),count:3,window:{start:window.start,end:window.end},
      dryRun:true,profile:'context-v2',disableFallback:true});
    if(result.status!=='prepared')throw Error('Expected an offline section request.');
    requests.push(await reference(resolve(result.folder,'request.json')));
  }
  const corpusManifest=await reference(resolve(root,'prototype/corpus-manifest.json'));
  const corpus=z.object({permission_record:z.string()}).passthrough().parse(JSON.parse((await verified(corpusManifest)).toString()));
  const permissionEvidence=await reference(resolve(root,'prototype',corpus.permission_record.split('#')[0]!));
  const tariff=await reference(resolve(root,'prototype/costs/groq-tariff-reference.json'));
  tariffSchema.parse(JSON.parse((await verified(tariff)).toString()));
  const implementations=[];
  for(const file of ['stages/selection-request.ts','stages/selection-sections.ts','stages/selection-schema.ts',
    'stages/selection-rate.ts','stages/selection-tokens.py','.model-cache/selection/tokenizer.json',
    'eval/selection-pilot-budget.ts','eval/selection-iteration-pilot.ts'])implementations.push(await reference(resolve(root,'prototype',file)));
  const manifest=manifestSchema.parse({schemaVersion:1,stage:'selection_iteration_pilot',profile:'context-v2',inputId:'ADDED-10',
    evaluationScope:'Exposed single-source development regression only. Not a held-out benchmark, render acceptance, or go decision.',
    sourceSha256:plan.sourceSha256,transcript:transcriptRef,analysis:analysisRef,
    transcriptIndex:await reference(transcriptIndex),analysisIndex:await reference(analysisIndex),pipelineConfig,
    plan:await reference(prepared.path),
    tariff,implementations,permissionEvidence,corpusManifest,outputDir,sections:plan.windows,requests,
    maxCalls:32,ceilingNanodollars:750_000_000,perAttemptNanodollars:20_889_600,approvalRequired:true});
  const folder=resolve(root,'prototype/eval/iteration-01');
  await mkdir(folder,{recursive:true,mode:0o700});
  const path=resolve(folder,`manifest-${sha(JSON.stringify(manifest))}.json`);
  await publishTranscript(path,manifest);
  return {path,sha256:sha(await readFile(path)),sections:manifest.sections.length,requests:requests.length,
    approvalRequired:true,maxCalls:32,ceilingUSD:.75,maximumReservedUSD:.6684672};
}

/** Approval is detached and hash-bound, so running a prepared manifest alone cannot submit requests. */
export async function runIterationPilot(manifestPath:string,approvalPath:string){
  const bytes=await readFile(manifestPath),manifestSha256=sha(bytes);
  validatePilotApproval(await json(approvalPath),manifestSha256);
  const manifest=manifestSchema.parse(JSON.parse(bytes.toString()));
  if(manifest.outputDir!==resolve(root,'prototype/outputs/selection/iteration-01'))throw Error('Pilot output directory differs.');
  for(const value of [manifest.transcript,manifest.analysis,manifest.transcriptIndex,manifest.analysisIndex,manifest.pipelineConfig,
    manifest.plan,manifest.tariff,manifest.permissionEvidence,
    manifest.corpusManifest,...manifest.implementations,...manifest.requests])await verified(value);
  const tariff=tariffSchema.parse(JSON.parse((await verified(manifest.tariff)).toString()));
  if(tariff.contextWindowTokens*tariff.inputNanodollarsPerToken+2048*tariff.outputNanodollarsPerToken!==manifest.perAttemptNanodollars)
    throw Error('Pilot tariff reservation differs.');
  const folder=resolve(dirname(manifestPath),`run-${manifestSha256}`);await mkdir(folder,{recursive:true,mode:0o700});
  const lock=resolve(folder,'.run-lock');
  try{await mkdir(lock,{mode:0o700});}catch{throw Error('Pilot is locked. Inspect the running invocation before recovery.');}
  try{
    const result=await selectSections({transcriptPath:manifest.transcript.path,analysisPath:manifest.analysis.path,
      outputDir:manifest.outputDir,profile:'context-v2',disableFallback:true,beforeSubmit:async submission=>{
        if(submission.provider!=='groq'||sha(JSON.stringify(submission.body))!==submission.requestSha256
          ||JSON.stringify(requestBody(submission.body.messages))!==JSON.stringify(submission.body))throw Error('Pilot provider, model or request configuration differs.');
        const data=z.object({inputId:z.literal('ADDED-10')}).passthrough().parse(JSON.parse(submission.body.messages[1]!.content));
        if(data.inputId!==manifest.inputId)throw Error('Pilot source differs.');
        await verified(manifest.transcript);await verified(manifest.analysis);
        const reservation=await reservePilotSubmission({folder:resolve(folder,'budget'),manifestSha256,
          requestSha256:submission.requestSha256,responsePath:submission.responsePath,
          limits:{maxCalls:manifest.maxCalls,ceilingNanodollars:manifest.ceilingNanodollars,perAttemptNanodollars:manifest.perAttemptNanodollars}});
        process.stderr.write(`Pilot reserved call ${reservation.ordinal}/${manifest.maxCalls}; errors and unknown outcomes retain their allowance.\n`);
      }});
    await publishTranscript(resolve(folder,`outcome-${sha(JSON.stringify(result))}.json`),result);
    return result;
  }finally{await rmdir(lock);}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const [mode,manifest,approval]=process.argv.slice(2);
    if(mode==='--prepare'&&process.argv.length===3)console.log(JSON.stringify(await prepareIterationPilot()));
    else if(mode==='--run'&&manifest&&approval&&process.argv.length===5)console.log(JSON.stringify(await runIterationPilot(resolve(manifest),resolve(approval))));
    else throw Error('Usage: node eval/selection-iteration-pilot.ts --prepare | --run MANIFEST.json OWNER_APPROVAL.json');
  }catch(error){console.error(error instanceof Error?error.message:'Pilot failed; inspect saved evidence before recovery.');process.exitCode=1;}
}
