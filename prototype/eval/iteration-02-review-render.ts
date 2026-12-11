import {readFile, mkdir, rmdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {checksum} from '../stages/transcription-input.ts';
import {analysisResultSchema} from '../stages/analysis-schema.ts';
import {defaultReframeConfig, reframe} from '../stages/reframe.ts';
import {reframeRequestSchema, reframeResultSchema, validateReframe} from '../stages/reframe-schema.ts';
import {renderingReframeRequest, validateFrameOutcomes, validateFrames, frameSpecSchema, renderClip} from '../stages/render.ts';
import {publishTranscript} from '../stages/transcript-corpus.ts';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const hash=z.string().regex(/^[a-f0-9]{64}$/),ref=z.object({path:z.string(),sha256:hash}).strict();
const bound=z.object({allowedInterval:z.object({min:z.number(),max:z.number()}).passthrough()}).passthrough();
const cut=z.object({status:z.literal('snapped'),start:z.number(),end:z.number(),proposal:z.object({rank:z.number().int()}).passthrough(),
  startBoundary:bound,endBoundary:bound}).passthrough();
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
async function reference(path:string){return {path:resolve(path),sha256:await checksum(path)};}
async function verify(value:z.infer<typeof ref>){if(await checksum(value.path)!==value.sha256)throw Error('Review-render evidence changed; inspect inputs before continuing.');}
async function read(value:z.infer<typeof ref>):Promise<unknown>{await verify(value);return JSON.parse(await readFile(value.path,'utf8')) as unknown;}
const planSchema=z.object({schemaVersion:z.literal(1),stage:z.literal('iteration_02_local_review_render_plan'),
  audit:ref,subset:ref,reframing:ref,workingSource:ref,implementations:z.array(ref),outputDir:z.string(),
  reframeRequest:reframeRequestSchema,clips:z.array(z.object({reviewOrder:z.number().int(),key:z.string(),
    spec:frameSpecSchema})).length(10)}).passthrough();

export async function prepareLocalReviewRenders(){
  const audit={path:resolve(root,'prototype/eval/iteration-02/frame-preflight/audit-76aee45a7505d1fc989506d8ce557c03a2ec45615838716d2f7d5a21a13d7259.json'),
    sha256:'c742f120a96669219f89080edc5be85ce54b3e9c12d33652a853586d5b38bc1c'};
  const frame=z.object({preparation:ref,workingSource:ref,implementations:z.array(ref),frames:z.unknown(),cuts:z.array(cut),
    candidates:z.array(z.object({key:z.string(),frameStatus:z.string(),nativeRank:z.number().nullable()}).passthrough())})
    .passthrough().parse(await read(audit));
  for(const value of [...frame.implementations,frame.workingSource])await verify(value);
  const prepared=z.object({analysis:ref,transcript:ref}).passthrough().parse(await read(frame.preparation));
  await verify(prepared.transcript);
  const analysis=analysisResultSchema.parse(await read(prepared.analysis));
  const outcomes=validateFrameOutcomes(frame.frames,frame.cuts);
  if(outcomes.clips.length!==10)throw Error('The prepared review cohort must contain exactly ten native-safe candidates.');
  const mapping=outcomes.clips.map((spec,i)=>{
    const candidate=frame.candidates.find(c=>c.frameStatus==='safe'&&c.nativeRank===spec.rank);
    const original=frame.cuts.find(c=>c.proposal.rank===spec.rank);
    if(!candidate||!original)throw Error('Native-safe candidate provenance is missing.');
    return {reviewOrder:i+1,key:candidate.key,originalNativeRank:spec.rank,spec:{...spec,rank:i+1},
      cut:{...original,start:spec.sourceStart,end:spec.sourceEnd,proposal:{...original.proposal,rank:i+1}}};
  });
  validateFrames(mapping.map(c=>c.spec),mapping.map(c=>c.cut));
  const outputDir=resolve(root,'prototype/outputs/reviews/iteration-02-lecture');
  await mkdir(outputDir,{recursive:true,mode:0o700});
  const subset={schemaVersion:1,stage:'native_frame_review_subset',inputId:analysis.inputId,sourceSha256:analysis.sourceSha256,
    transcriptSha256:prepared.transcript.sha256,analysisSha256:prepared.analysis.sha256,audit,
    scope:'Ten automatic technical survivors of the historical 33-proposal pool. Review order is not a new model ranking.',
    completeCorpus:false,originalCandidateCount:33,excludedCandidateCount:23,clips:mapping,newEditorialKeepRate:null};
  const subsetPath=resolve(outputDir,`subset-${digest(subset)}.json`);await publishTranscript(subsetPath,subset);
  const subsetRef=await reference(subsetPath);
  const config=await defaultReframeConfig();
  const request=renderingReframeRequest(config,analysis,{inputId:analysis.inputId,analysisSha256:prepared.analysis.sha256,
    transcriptSha256:prepared.transcript.sha256,snappingSha256:subsetRef.sha256},
    mapping.map(c=>({rank:c.reviewOrder,start:c.spec.sourceStart,end:c.spec.sourceEnd})));
  const reframed=await reframe(request,{outputDir:resolve(outputDir,'plans'),python:resolve(root,'prototype/.venv/bin/python')});
  if(reframed.result.clips.some(c=>c.qualityStatus!=='ready'))throw Error('Reframing flagged a review candidate; no render has started.');
  const implementations=await Promise.all(['eval/iteration-02-review-render.ts','stages/render.ts','stages/render.py',
    'stages/reframe.ts','stages/reframe.py','stages/reframe-schema.ts'].map(path=>reference(resolve(root,'prototype',path))));
  const plan={schemaVersion:1,stage:'iteration_02_local_review_render_plan',audit,subset:subsetRef,
    reframing:{path:reframed.path,sha256:reframed.sha256},workingSource:frame.workingSource,implementations,
    outputDir,reframeRequest:request,clips:mapping.map(({reviewOrder,key,spec})=>({reviewOrder,key,spec})),
    completeCorpus:false,newModelGeneration:false,newEditorialKeepRate:null,hostedRequests:0,
    execution:'Sequential local 720x1280 renders using the existing two-thread worker; one clip at a time.'};
  planSchema.parse(plan);
  const path=resolve(outputDir,`render-plan-${digest(plan)}.json`);await publishTranscript(path,plan);
  return {...await reference(path),clips:10,sourceSeconds:mapping.reduce((n,c)=>n+c.spec.sourceEnd-c.spec.sourceStart,0)};
}

export async function renderLocalReview(planPath:string){
  const planBytes=await readFile(planPath,'utf8'),plan=planSchema.parse(JSON.parse(planBytes));
  if(resolve(planPath)!==resolve(plan.outputDir,`render-plan-${digest(JSON.parse(planBytes))}.json`)
    ||plan.outputDir!==resolve(root,'prototype/outputs/reviews/iteration-02-lecture'))throw Error('Review plan identity or output folder differs.');
  for(const value of [plan.audit,plan.subset,plan.reframing,plan.workingSource,...plan.implementations])await verify(value);
  const reframed=validateReframe(reframeResultSchema.parse(await read(plan.reframing)),plan.reframeRequest);
  const lock=resolve(plan.outputDir,'.render-lock');
  try{await mkdir(lock,{mode:0o700});}catch{throw Error('Local review render is locked. Inspect the existing invocation before recovery.');}
  try{
    const entries=[];
    for(const candidate of plan.clips){
      const clip=reframed.clips.find(c=>c.rank===candidate.spec.rank);
      if(!clip)throw Error('Review render has no matching reframing clip.');
      process.stderr.write(`Lecture review ${candidate.reviewOrder}/10 (${candidate.key}): verifying saved media or rendering locally.\n`);
      const output=await renderClip({sourcePath:plan.workingSource.path,sourceSha256:plan.workingSource.sha256,
        planSha256:plan.reframing.sha256,snappingSha256:plan.subset.sha256,inputId:reframed.inputId,
        clip,spec:candidate.spec,media:reframed.media,outputDir:plan.outputDir});
      entries.push({...candidate,path:output.path,sha256:output.sha256,receiptPath:output.receiptPath,
        receiptSha256:output.receiptSha256,metadata:output.metadata,metrics:output.metrics,reused:output.reused});
      process.stderr.write(`Lecture review ${candidate.reviewOrder}/10: rendered and verified (${output.metadata.frameCount} frames).\n`);
    }
    const result={schemaVersion:1,stage:'iteration_02_local_review_renders',plan:await reference(planPath),
      scope:'Technical survivor review set from historical proposals; no new generation or editorial Keep verdict.',
      originalCandidateCount:33,renderedCandidateCount:entries.length,completeCorpus:false,newEditorialKeepRate:null,entries};
    const path=resolve(plan.outputDir,`renders-${digest(result)}.json`);await publishTranscript(path,result);
    return {...await reference(path),clips:entries.length};
  }finally{await rmdir(lock);}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{const args=process.argv.slice(2);if(args.length===0)console.log(JSON.stringify(await prepareLocalReviewRenders()));
    else if(args.length===2&&args[0]==='--render')console.log(JSON.stringify(await renderLocalReview(resolve(args[1]!))));
    else throw Error('Use no arguments for local preparation, or --render PLAN.json for sequential local rendering.');
  }catch(error){console.error(error instanceof Error?error.message:'Local review rendering failed. Inspect saved evidence before recovery.');process.exitCode=1;}
}
