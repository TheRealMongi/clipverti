import {readFile,mkdir,access,rmdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {checksum} from '../stages/transcription-input.ts';
import {publishTranscript} from '../stages/transcript-corpus.ts';
import {scoringCandidateSchema,scoringMessages,scoringRequestBody,scoringPolicy,validateScoringResponse} from '../stages/selection-scoring.ts';
import {rankingContextSchema} from '../stages/selection-sentences.ts';
import {curlGroqRequest} from '../stages/groq-curl.ts';
import {countRequestTokens,reserveSelectionRequest} from '../stages/selection-rate.ts';
import {remainingRecoveryBudget} from './selection-recovery-budget.ts';
import {reservePilotSubmission} from './selection-pilot-budget.ts';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const hash=z.string().regex(/^[a-f0-9]{64}$/),ref=z.object({path:z.string(),sha256:hash}).strict();
const required=['eval/selection-scoring-provider.ts','eval/selection-recovery-budget.ts','eval/selection-pilot-budget.ts',
  'stages/selection-scoring.ts','stages/selection-sentences.ts','stages/selection-sections.ts','stages/selection-request.ts',
  'stages/selection-schema.ts','stages/transcript-schema.ts','stages/analysis-schema.ts','stages/selection-rate.ts',
  'stages/groq-curl.ts','stages/selection-tokens.py','.model-cache/selection/tokenizer.json'];
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const textHash=(v:string)=>createHash('sha256').update(v).digest('hex');
async function verify(r:z.infer<typeof ref>){if(await checksum(r.path)!==r.sha256)throw Error('Scoring execution evidence changed.');}
async function read(r:z.infer<typeof ref>):Promise<unknown>{await verify(r);return JSON.parse(await readFile(r.path,'utf8')) as unknown;}
async function exists(path:string){try{await access(path);return true;}catch(error){if(error instanceof Error&&'code'in error&&error.code==='ENOENT')return false;throw error;}}
export async function scoringExecutionImplementations(){return Promise.all(required.map(async path=>
  ({path:resolve(root,path),sha256:await checksum(resolve(root,path))})));}

export const scoringExecutionManifestSchema=z.object({schemaVersion:z.literal(1),stage:z.literal('bounded_scoring_execution_scope'),
  provider:z.literal('groq'),model:z.literal('openai/gpt-oss-120b'),inputId:z.string(),preparation:ref,pool:ref,
  transcript:ref,analysis:ref,budget:ref,batches:z.array(ref).min(1).max(10),rankingContext:rankingContextSchema,
  implementations:z.array(ref).min(1),evidence:z.array(ref).min(1),maxAdditionalAttempts:z.number().int().min(1).max(10),
  freeTierOnly:z.literal(true),paidUsageAuthorized:z.literal(false),automaticRetries:z.literal(0)}).strict();
const receiptSchema=z.object({requestSha256:hash,responseSha256:hash,status:z.number().int().min(100).max(599),
  text:z.string().max(1048576),receivedAt:z.number().nonnegative(),elapsedSeconds:z.number().nonnegative()}).strict();
const intentSchema=z.object({manifestSha256:hash,requestSha256:hash,batchOrdinal:z.number().int().positive()}).strict();
const envelope=z.object({choices:z.array(z.object({finish_reason:z.literal('stop'),
  message:z.object({content:z.string()}).passthrough()}).passthrough()).length(1)}).passthrough();

/** Construction is offline. Every submission requires exact detached authority and a durable claim. */
export async function createScoringExecutor(value:unknown,options:{approval?:z.infer<typeof ref>;
  transport?:typeof curlGroqRequest;counter?:typeof countRequestTokens;rate?:typeof reserveSelectionRequest}={}){
  const manifestRef=ref.parse(value),manifest=scoringExecutionManifestSchema.parse(await read(manifestRef));
  if(manifest.maxAdditionalAttempts!==manifest.batches.length)throw Error('Scoring scope allows exactly one attempt per fixed batch.');
  for(const path of required)if(!manifest.implementations.some(r=>resolve(r.path)===resolve(root,path)))throw Error('Scoring scope omits required implementation.');
  const refs=[manifestRef,manifest.preparation,manifest.pool,manifest.transcript,manifest.analysis,manifest.budget,
    ...manifest.batches,...manifest.implementations,...manifest.evidence];
  const verifyAll=async()=>{for(const r of refs)await verify(r);};await verifyAll();
  const prep=z.object({policy:z.unknown()}).passthrough().parse(await read(manifest.preparation));
  if(JSON.stringify(prep.policy)!==JSON.stringify(scoringPolicy))throw Error('Scoring policy differs from prepared evidence.');
  const restored=z.object({pool:z.array(scoringCandidateSchema).min(10)}).passthrough().parse(await read(manifest.pool));
  const t=await read(manifest.transcript),a=await read(manifest.analysis),budget=await read(manifest.budget);
  if(z.object({inputId:z.string()}).parse(t).inputId!==manifest.inputId
    ||z.object({inputId:z.string(),transcriptSha256:hash}).parse(a).inputId!==manifest.inputId
    ||z.object({transcriptSha256:hash}).parse(a).transcriptSha256!==manifest.transcript.sha256)
    throw Error('Scoring execution source/transcript identities differ.');
  const remaining=await remainingRecoveryBudget(budget);
  if(manifest.maxAdditionalAttempts>remaining.maxCalls)throw Error('Scoring exceeds remaining original allowance.');
  const batches:{candidateIds:string[];inputTokens:number;body:ReturnType<typeof scoringRequestBody>;bodySha256:string}[]=[];
  const seen:string[]=[];
  for(const r of manifest.batches){
    const b=z.object({candidateIds:z.array(z.string()).min(1).max(8),inputTokens:z.number().int().nonnegative().max(4800),
      body:z.unknown(),bodySha256:hash}).strict().parse(await read(r));
    const pool=b.candidateIds.map(id=>{const candidate=restored.pool.find(c=>c.id===id);if(!candidate)throw Error('Unknown scoring candidate.');return candidate;});
    const expected=scoringRequestBody(scoringMessages(t,a,pool,manifest.rankingContext));
    if(JSON.stringify(b.body)!==JSON.stringify(expected)||b.bodySha256!==digest(expected))throw Error('Fixed scoring body differs from full candidate evidence.');
    seen.push(...b.candidateIds);batches.push({...b,body:expected});
  }
  if(new Set(seen).size!==seen.length||seen.length!==restored.pool.length||restored.pool.some(c=>!seen.includes(c.id)))
    throw Error('Scoring batches must cover all candidate IDs exactly once.');
  const counts=await(options.counter??countRequestTokens)(batches.map(b=>b.body));
  if(counts.length!==batches.length||counts.some((n,i)=>n!==batches[i]!.inputTokens||n>4800||!Number.isSafeInteger(n)))
    throw Error('Scoring request token evidence differs.');
  const folder=resolve(dirname(manifestRef.path),`execution-${manifestRef.sha256}`);
  const authority=async()=>{
    if(!options.approval)throw Error('Scoring execution needs exact owner approval.');
    z.object({schemaVersion:z.literal(1),stage:z.literal('bounded_scoring_execution_approval'),approved:z.literal(true),
      approvedBy:z.literal('owner'),approvedAt:z.iso.datetime(),manifestSha256:z.literal(manifestRef.sha256),
      provider:z.literal('groq'),maxAdditionalAttempts:z.literal(manifest.maxAdditionalAttempts),freeTierOnly:z.literal(true),
      paidUsageAuthorized:z.literal(false)}).strict().parse(await read(ref.parse(options.approval)));
  };
  const execute=async(ordinal:number)=>{
    z.number().int().min(1).max(batches.length).parse(ordinal);await verifyAll();await authority();
    const batch=batches[ordinal-1]!,requestSha256=batch.bodySha256,prefix=resolve(folder,`batch-${ordinal}`);
    await mkdir(folder,{recursive:true,mode:0o700});
    const lock=`${prefix}.lock`;try{await mkdir(lock,{mode:0o700});}catch{throw Error('Scoring batch is already active; inspect it before recovery.');}
    try{
      const intentPath=`${prefix}.intent.json`,responsePath=`${prefix}.response.json`,resultPath=`${prefix}.result.json`;
      const claimed=await exists(intentPath),responded=await exists(responsePath);
      if(claimed){
        const intent=intentSchema.parse(JSON.parse(await readFile(intentPath,'utf8')));
        if(intent.manifestSha256!==manifestRef.sha256||intent.requestSha256!==requestSha256||intent.batchOrdinal!==ordinal)
          throw Error('Scoring attempt identity changed.');
        if(!responded)throw Error('Scoring outcome uncertain; no automatic resubmission.');
      }else{
        if(responded||await exists(resultPath))throw Error('Unclaimed scoring evidence exists.');
        const key=process.env.GROQ_API_KEY?.trim();if(!key)throw Error('Configure GROQ_API_KEY in the private prototype environment.');
        const slot=await(options.rate??reserveSelectionRequest)(requestSha256,batch.inputTokens+2048,responsePath);
        if(!slot.ready)return {status:'deferred' as const,retryAt:slot.retryAt};
        await verifyAll();await authority();const limits=await remainingRecoveryBudget(budget);
        await reservePilotSubmission({folder:resolve(folder,'budget'),manifestSha256:manifestRef.sha256,requestSha256,responsePath,
          limits:{maxCalls:Math.min(limits.maxCalls,manifest.maxAdditionalAttempts),ceilingNanodollars:limits.ceilingNanodollars,
            perAttemptNanodollars:limits.perAttemptNanodollars}});
        await publishTranscript(intentPath,{manifestSha256:manifestRef.sha256,requestSha256,batchOrdinal:ordinal});
        const started=performance.now();const response=await(options.transport??curlGroqRequest)(batch.body,key);
        const receipt=receiptSchema.parse({...response,requestSha256,responseSha256:textHash(response.text),
          receivedAt:Date.now(),elapsedSeconds:(performance.now()-started)/1000});
        await publishTranscript(responsePath,receipt);
      }
      const receipt=receiptSchema.parse(JSON.parse(await readFile(responsePath,'utf8')));
      if(receipt.requestSha256!==requestSha256||receipt.responseSha256!==textHash(receipt.text))throw Error('Saved scoring response checksum differs.');
      if(receipt.status!==200)throw Error('Scoring HTTP response needs review; no automatic retry.');
      const parsed=envelope.parse(JSON.parse(receipt.text));
      const scores=validateScoringResponse(JSON.parse(parsed.choices[0]!.message.content),batch.candidateIds);
      const result={requestSha256,receiptSha256:await checksum(responsePath),scores};
      await publishTranscript(resultPath,result);
      return {status:'complete' as const,...result,path:resultPath,sha256:await checksum(resultPath)};
    }finally{await rmdir(lock);}
  };
  return {execute,manifest:manifestRef,folder,candidates:restored.pool,batchCount:batches.length};
}
