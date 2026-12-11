import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFile,mkdir,rmdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {checksum} from './transcription-input.ts';
import {transcriptSchema} from './transcript-schema.ts';
import {analysisResultSchema} from './analysis-schema.ts';
import {clipSchema} from './selection-schema.ts';
import {snapCuts,defaultSnapConfig} from './snap-cuts.ts';
import {sentenceBoundaryPlanningSchema} from './selection-sentences.ts';
import {invokeFramePlanner,validateFrameOutcomes} from './render.ts';
import {cachedFramePlan} from './frame-plan-cache.ts';
import {publishTranscript} from './transcript-corpus.ts';
import type {SentencePipelineCut} from './selection-sentence-pipeline.ts';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const ref=z.object({path:z.string().min(1),sha256:hash}).strict();
const inputs=z.object({manifest:ref,transcript:ref,analysis:ref,permissionEvidence:ref,outputDir:z.string().min(1),
  boundaryPlanning:sentenceBoundaryPlanningSchema.optional()}).strict();
const interval=z.object({min:z.number().finite().nonnegative(),max:z.number().finite().nonnegative()}).passthrough();
const boundary=z.object({allowedInterval:interval}).passthrough();
const cutsSchema=z.array(z.object({status:z.literal('snapped'),start:z.number(),end:z.number(),proposal:clipSchema,
  startBoundary:boundary,endBoundary:boundary}).passthrough()).min(1).max(20);
const sha=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
async function reference(path:string){return {path:resolve(path),sha256:await checksum(path)};}
async function verify(value:z.infer<typeof ref>){if(await checksum(value.path)!==value.sha256)throw Error('Native adapter input changed; inspect saved evidence before retrying.');}
async function read(value:z.infer<typeof ref>):Promise<unknown>{await verify(value);return JSON.parse(await readFile(value.path,'utf8')) as unknown;}

/** Caller-approved permission evidence is bound by hash; this is not a licence-verification service. */
export async function createVerifiedNativeAdapter(value:unknown,options:{probe?:typeof invokeFramePlanner;
  runtime?:{python:string;ffprobe:string}}={}){
  const config=inputs.parse(value);
  const transcript=transcriptSchema.parse(await read(config.transcript));
  const analysis=analysisResultSchema.parse(await read(config.analysis));
  const manifest=z.object({permission_record:z.string().min(1),files:z.array(z.object({id:z.string(),path:z.string(),
    sha256:hash,duration_eligible:z.boolean(),working_copy:z.object({path:z.string(),sha256:hash}).passthrough().optional()}).passthrough())})
    .passthrough().parse(await read(config.manifest));
  const permissionPath=resolve(dirname(config.manifest.path),manifest.permission_record.split('#')[0]!);
  if(resolve(config.permissionEvidence.path)!==permissionPath)throw Error('Native adapter permission record differs from the corpus manifest.');
  await verify(config.permissionEvidence);
  if(!(await readFile(permissionPath)).length)throw Error('Native adapter needs the saved source permission record.');
  const source=manifest.files.find(f=>f.id===transcript.inputId);
  if(!source?.duration_eligible||analysis.inputId!==transcript.inputId||source.sha256!==transcript.sourceSha256
    ||analysis.sourceSha256!==transcript.sourceSha256||analysis.transcriptSha256!==config.transcript.sha256
    ||analysis.durationSeconds!==transcript.durationSeconds)throw Error('Native adapter source/transcript/analysis identities differ.');
  const mediaSource=source.working_copy??source;
  const physicalSource={path:resolve(root,mediaSource.path),sha256:mediaSource.sha256};
  await verify(physicalSource);
  const run=promisify(execFile);
  const runtime=options.runtime??{python:(await run(resolve(root,'prototype/.venv/bin/python'),['--version'])).stdout,
    ffprobe:(await run('ffprobe',['-version'])).stdout};
  const implementations=await Promise.all(['selection-native-adapter.ts','selection-sentences.ts','frame-plan-cache.ts','snap-cuts.ts','render.ts','render.py','render-frames.py']
    .map(p=>reference(resolve(root,'prototype/stages',p))));
  const adapter={schemaVersion:1,stage:'verified_native_selection_adapter',inputId:transcript.inputId,
    inputs:config,physicalSource,implementations,runtime,scope:'Native frame preflight only; no model, render or editorial verdict.'};
  await mkdir(config.outputDir,{recursive:true,mode:0o700});
  const manifestPath=resolve(config.outputDir,`adapter-${sha(adapter)}.json`);await publishTranscript(manifestPath,adapter);
  const adapterRef=await reference(manifestPath);
  const evidence:{adapter:z.infer<typeof ref>;frames:z.infer<typeof ref>;reused:boolean}[]=[];
  const verifyInputs=async()=>{for(const item of [config.manifest,config.transcript,config.analysis,config.permissionEvidence,
    physicalSource,adapterRef,...implementations])await verify(item);};
  const nativeFrames=async(cutValues:SentencePipelineCut[])=>{
    const cuts=cutsSchema.parse(cutValues);
    // Reconstruct protected intervals independently instead of trusting supplied boundary metadata.
    const expected=snapCuts({inputId:transcript.inputId,durationSeconds:transcript.durationSeconds,
      words:transcript.segments.flatMap(s=>s.words),cutTimes:analysis.shots.slice(1).map(s=>s.start),
      clips:cuts.map(c=>c.proposal),config:defaultSnapConfig,contextPolicy:'preserve_requested_interval',
      ...(config.boundaryPlanning??{})});
    for(const [i,cut] of cuts.entries()){
      const actual=expected.decisions[i]!;
      if(actual.status!=='snapped'||cut.start!==actual.start||cut.end!==actual.end
        ||JSON.stringify(cut.startBoundary.allowedInterval)!==JSON.stringify(actual.startBoundary.allowedInterval)
        ||JSON.stringify(cut.endBoundary.allowedInterval)!==JSON.stringify(actual.endBoundary.allowedInterval))
        throw Error('Native adapter cut differs from the reconstructed protected interval.');
    }
    await verifyInputs();
    const lock=resolve(config.outputDir,`.native-${sha({adapter:adapterRef.sha256,cuts})}.lock`);
    try{await mkdir(lock,{mode:0o700});}catch{throw Error('Native adapter probe is locked; inspect the existing invocation before recovery.');}
    try{
      const plan={media:analysis.media,clips:cuts.map(c=>({rank:c.proposal.rank,sourceStart:c.start,sourceEnd:c.end,qualityStatus:'ready'}))};
      const validate=(value:unknown)=>{
        const frames=validateFrameOutcomes(value,cuts);
        if(frames.width!==analysis.media.width||frames.height!==analysis.media.height||frames.sourceOriginSeconds!==analysis.media.sourceOriginSeconds)
          throw Error('Native adapter source geometry or origin differs from analysis.');
        const words=transcript.segments.flatMap(s=>s.words);
        if(frames.clips.some(c=>words.some(w=>[c.sourceStart,c.sourceEnd].some(t=>w.start!+1e-7<t&&t<w.end!-1e-7))))
          throw Error('Native adapter frame boundary intersects source speech.');
        return frames;
      };
      const result=await cachedFramePlan({sourcePath:physicalSource.path,sourceSha256:physicalSource.sha256,
        planSha256:adapterRef.sha256,snappingSha256:sha(cuts),plannerSha256:implementations.at(-1)!.sha256,
        workerSha256:implementations.at(-2)!.sha256,runtimeSha256:sha(runtime)},
      {sourcePath:physicalSource.path,plan,cuts},async request=>validate(await (options.probe??invokeFramePlanner)(request)),config.outputDir);
      const frames=validate(result.value);
      await verifyInputs();
      evidence.push({adapter:adapterRef,frames:{path:result.path,sha256:result.sha256},reused:result.reused});
      return frames;
    }finally{await rmdir(lock);}
  };
  return {nativeFrames,adapter:adapterRef,evidence:()=>evidence.map(v=>({...v})),physicalSource};
}
