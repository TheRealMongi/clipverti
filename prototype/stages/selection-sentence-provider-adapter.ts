import {readFile,mkdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {checksum} from './transcription-input.ts';
import {transcriptSchema} from './transcript-schema.ts';
import {analysisResultSchema} from './analysis-schema.ts';
import {clipSchema,validateCandidates} from './selection-schema.ts';
import {selectClips,requestBody,type Message,type Transport} from './selection-request.ts';
import {sentenceMessages,sentenceRankingMessages,sentenceRankingContextMessages,rankingContextSchema} from './selection-sentences.ts';
import {reservePilotSubmission} from '../eval/selection-pilot-budget.ts';
import type {SentencePipelineDependencies} from './selection-sentence-pipeline.ts';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const hash=z.string().regex(/^[a-f0-9]{64}$/),ref=z.object({path:z.string().min(1),sha256:hash}).strict();
const positive=z.number().int().positive();
export const sentenceProviderManifestSchema=z.object({schemaVersion:z.literal(1),stage:z.literal('sentence_selection_provider_manifest'),
  profile:z.literal('sentence-v3'),provider:z.literal('groq'),model:z.literal('openai/gpt-oss-120b'),inputId:z.string(),
  transcript:ref,analysis:ref,tariff:ref,permissionEvidence:ref,implementations:z.array(ref).min(1),
  sections:z.array(z.object({start:z.number().finite().nonnegative(),end:z.number().finite().positive(),requestSha256:hash}).strict()),
  rankingOnly:z.object({pool:ref,count:positive.max(10),requestSha256:hash}).strict().optional(),
  rankingContext:rankingContextSchema.optional(),
  maxProviderAttempts:positive.max(32),ceilingNanodollars:positive.max(1_500_000_000),perAttemptNanodollars:positive}).strict()
  .superRefine((v,c)=>{
    if(v.rankingOnly?v.sections.length!==0:v.sections.length===0)
      c.addIssue({code:'custom',message:'Choose section generation or an exact ranking-only request, never both.'});
  });
const requiredFiles=['stages/selection-sentence-provider-adapter.ts','stages/selection-request.ts','stages/selection-schema.ts',
  'stages/selection-rate.ts','stages/groq-curl.ts','stages/selection-sentences.ts','stages/selection-sentence-pipeline.ts',
  'stages/selection-tokens.py','.model-cache/selection/tokenizer.json','eval/selection-pilot-budget.ts'];
const sha=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
async function reference(path:string){return {path:resolve(path),sha256:await checksum(path)};}
async function verify(value:z.infer<typeof ref>){if(await checksum(value.path)!==value.sha256)throw Error('Sentence provider evidence changed; prepare a new manifest before execution.');}
async function read(value:z.infer<typeof ref>):Promise<unknown>{await verify(value);return JSON.parse(await readFile(value.path,'utf8')) as unknown;}
export async function sentenceProviderImplementationReferences(){return Promise.all(requiredFiles.map(p=>reference(resolve(root,'prototype',p))));}
export class SentenceProviderDeferred extends Error{
  readonly retryAt:number;
  constructor(retryAt:number){super('Local account pacing deferred this request; no new provider submission.');this.retryAt=retryAt;this.name='SentenceProviderDeferred';}
}
type Context=Parameters<SentencePipelineDependencies['request']>[1];

/** Constructor/prepare never submit. Execution requires detached, exact-manifest owner authority. */
export async function createSentenceProviderAdapter(value:unknown,options:{approval?:z.infer<typeof ref>;transport?:Transport;
  tokenCounter?:(bodies:unknown[])=>Promise<number[]>}={}){
  const manifestRef=ref.parse(value),manifest=sentenceProviderManifestSchema.parse(await read(manifestRef));
  for(const file of requiredFiles){
    if(!manifest.implementations.some(r=>resolve(r.path)===resolve(root,'prototype',file)))throw Error('Sentence provider manifest omits a required implementation.');
  }
  const references=[manifestRef,manifest.transcript,manifest.analysis,manifest.tariff,manifest.permissionEvidence,
    ...(manifest.rankingOnly?[manifest.rankingOnly.pool]:[]),...manifest.implementations];
  const verifyInputs=async()=>{for(const r of references)await verify(r);};
  await verifyInputs();
  if(!(await readFile(manifest.permissionEvidence.path)).length)throw Error('Sentence provider needs the recorded source permission evidence.');
  const transcript=transcriptSchema.parse(await read(manifest.transcript)),analysis=analysisResultSchema.parse(await read(manifest.analysis));
  if(transcript.inputId!==manifest.inputId||analysis.inputId!==manifest.inputId||analysis.transcriptSha256!==manifest.transcript.sha256
    ||analysis.sourceSha256!==transcript.sourceSha256||analysis.durationSeconds!==transcript.durationSeconds)
    throw Error('Sentence provider source/transcript/analysis identities differ.');
  const tariff=z.object({provider:z.literal('groq'),model:z.literal('openai/gpt-oss-120b'),contextWindowTokens:z.literal(131072),
    inputNanodollarsPerToken:positive,outputNanodollarsPerToken:positive}).passthrough().parse(await read(manifest.tariff));
  if(tariff.contextWindowTokens*tariff.inputNanodollarsPerToken+2048*tariff.outputNanodollarsPerToken!==manifest.perAttemptNanodollars)
    throw Error('Sentence provider worst-case tariff reservation differs.');
  const rankingPool=manifest.rankingOnly?
    z.array(clipSchema).min(10).max(20).parse(await read(manifest.rankingOnly.pool)):undefined;
  const rankingMessages=(pool:z.infer<typeof clipSchema>[],count:number)=>manifest.rankingContext
    ?sentenceRankingContextMessages(transcript,analysis,pool,count,manifest.rankingContext)
    :sentenceRankingMessages(transcript,analysis,pool,count);
  if(rankingPool&&manifest.rankingOnly){
    validateCandidates({clips:rankingPool},transcript.durationSeconds,rankingPool.length);
    if(sha(requestBody(rankingMessages(rankingPool,manifest.rankingOnly.count)))!==manifest.rankingOnly.requestSha256)
      throw Error('Prepared ranking-only body differs from the fixed approved pool.');
  }
  for(const section of manifest.sections){
    if(section.end<=section.start||section.end>transcript.durationSeconds
      ||sha(requestBody(sentenceMessages(transcript,analysis,3,{start:section.start,end:section.end})))!==section.requestSha256)
      throw Error('Prepared sentence-section identity differs.');
  }
  const folder=resolve(dirname(manifestRef.path),`provider-${manifestRef.sha256}`);
  const evidence:{path:string;sha256:string;executorOrdinal:number;kind:string}[]=[];
  const checkMessages=(messages:Message[],context:Context)=>{
    z.enum(['section','ranking']).parse(context.kind);positive.parse(context.ordinal);
    if(manifest.rankingOnly&&(context.kind!=='ranking'||context.count!==manifest.rankingOnly.count
      ||JSON.stringify(context.pool)!==JSON.stringify(rankingPool)
      ||sha(requestBody(messages))!==manifest.rankingOnly.requestSha256))
      throw Error('Ranking-only scope forbids generation, changed pools and changed request bodies.');
    if(context.kind==='section'){
      if(context.count!==3||!context.window||context.pool||!manifest.sections.some(s=>s.start===context.window!.start&&s.end===context.window!.end))
        throw Error('Sentence provider section is outside the approved plan.');
      const window=z.object({start:z.number().finite(),end:z.number().finite()}).strict().parse(context.window);
      const planned=manifest.sections.find(s=>s.start===window.start&&s.end===window.end)!;
      if(JSON.stringify(messages)!==JSON.stringify(sentenceMessages(transcript,analysis,3,window))
        ||sha(requestBody(messages))!==planned.requestSha256)
        throw Error('Sentence provider section prompt differs from the approved preparation.');
    }else{
      if(!context.pool||context.window||context.count>10||JSON.stringify(messages)!==JSON.stringify(rankingMessages(context.pool,context.count)))
        throw Error('Sentence provider ranking differs from the actual supplied passage pool.');
    }
  };
  const checkAuthority=async()=>{
    if(!options.approval)throw Error('Sentence provider execution needs exact-manifest owner approval. Preparation alone cannot submit.');
    z.object({schemaVersion:z.literal(1),stage:z.literal('sentence_selection_execution_approval'),approved:z.literal(true),
      approvedBy:z.literal('owner'),approvedAt:z.iso.datetime(),manifestSha256:z.literal(manifestRef.sha256),
      provider:z.literal('groq'),maxProviderAttempts:z.literal(manifest.maxProviderAttempts),
      ceilingNanodollars:z.literal(manifest.ceilingNanodollars)}).strict().parse(await read(options.approval));
  };
  const execute=async(messages:Message[],context:Context,dryRun:boolean)=>{
    await verifyInputs();checkMessages(messages,context);
    if(!dryRun)await checkAuthority();
    await mkdir(folder,{recursive:true,mode:0o700});
    return selectClips({transcriptPath:manifest.transcript.path,analysisPath:manifest.analysis.path,outputDir:resolve(folder,'requests'),
      count:context.count,disableFallback:true,groqTransportMode:'curl',
      ...(dryRun?{dryRun:true}:{}),...(options.transport?{transport:options.transport}:{}),
      ...(options.tokenCounter?{tokenCounter:options.tokenCounter}:{}),
      ...(context.kind==='section'?{window:context.window!,sectionMessages:messages}:{messages,pool:context.pool!}),
      beforeSubmit:async submission=>{
        await verifyInputs();await checkAuthority();
        if(submission.provider!=='groq'||sha(submission.body)!==submission.requestSha256
          ||JSON.stringify(requestBody(submission.body.messages))!==JSON.stringify(submission.body))
          throw Error('Sentence provider model, request configuration or body hash differs.');
        await reservePilotSubmission({folder:resolve(folder,'budget'),manifestSha256:manifestRef.sha256,
          requestSha256:submission.requestSha256,responsePath:submission.responsePath,
          limits:{maxCalls:manifest.maxProviderAttempts,ceilingNanodollars:manifest.ceilingNanodollars,perAttemptNanodollars:manifest.perAttemptNanodollars}});
      }});
  };
  const prepare=async(messages:Message[],context:Context)=>{
    const result=await execute(messages,context,true);
    if(result.status!=='prepared')throw Error('Sentence provider preparation did not stay offline.');
    return {...await reference(resolve(result.folder,'request.json')),status:'prepared' as const};
  };
  const request:SentencePipelineDependencies['request']=async(messages,context)=>{
    const result=await execute(messages,context,false);
    if(result.status==='rate_limited')throw new SentenceProviderDeferred(result.retryAt);
    if(result.status!=='complete')throw Error('Sentence provider execution did not produce a saved completed response.');
    const value=z.object({clips:z.array(clipSchema)}).passthrough().parse(await read({path:result.path,sha256:result.sha256}));
    evidence.push({...await reference(result.path),executorOrdinal:context.ordinal,kind:context.kind});
    return {clips:value.clips};
  };
  return {prepare,request,evidence:()=>evidence.map(v=>({...v})),executionFolder:folder,manifest:manifestRef};
}
