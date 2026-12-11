import {readFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {checksum} from '../stages/transcription-input.ts';
import {transcriptSchema} from '../stages/transcript-schema.ts';
import {analysisResultSchema} from '../stages/analysis-schema.ts';
import {clipSchema} from '../stages/selection-schema.ts';
import {invokeFramePlanner, validateFrameOutcomes} from '../stages/render.ts';
import {publishTranscript} from '../stages/transcript-corpus.ts';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const hash=z.string().regex(/^[a-f0-9]{64}$/),ref=z.object({path:z.string(),sha256:hash});
const interval=z.object({min:z.number().nonnegative(),max:z.number().nonnegative()}).passthrough();
const cut=z.object({status:z.literal('snapped'),start:z.number(),end:z.number(),proposal:clipSchema,
  startBoundary:z.object({allowedInterval:interval}).passthrough(),endBoundary:z.object({allowedInterval:interval}).passthrough()}).passthrough();
async function reference(path:string){return {path:resolve(path),sha256:await checksum(path)};}
async function verified(value:z.infer<typeof ref>):Promise<unknown>{
  if(await checksum(value.path)!==value.sha256)throw Error('Saved frame-preflight evidence changed. Inspect inputs before retrying.');
  return JSON.parse(await readFile(value.path,'utf8')) as unknown;
}

/** Local native-frame probe of historical candidates; no provider, rendering or reframing invocation. */
export async function preflightHistoricalFrames(){
  const preparation={path:resolve(root,'prototype/outputs/selection/iteration-02-sentences/preparation-42895bf2c3d9038b09411b8a7889e590f5418f6d6ba5508fa8067475c9fe6e69.json'),
    sha256:'9ce5fd745dccbb5216a6bbbaf5cf7abc7beb9b3b45b7fb741b59927d931d9082'};
  const prepared=z.object({inputId:z.literal('ADDED-10'),transcript:ref,analysis:ref,corpusManifest:ref,
    permissionEvidence:ref,implementations:z.array(ref),historicalPreflight:z.array(z.object({key:z.string(),proposal:clipSchema,
      status:z.enum(['eligible','needs_review']),decision:z.unknown()}).passthrough()).length(33)}).passthrough().parse(await verified(preparation));
  for(const value of prepared.implementations)await verifiedBytes(value);
  await verifiedBytes(prepared.permissionEvidence);
  const transcript=transcriptSchema.parse(await verified(prepared.transcript));
  const analysis=analysisResultSchema.parse(await verified(prepared.analysis));
  const corpus=z.object({permission_record:z.string().min(1),files:z.array(z.object({id:z.string(),sha256:hash,
    duration_eligible:z.boolean(),working_copy:z.object({path:z.string(),sha256:hash}).optional()}).passthrough())})
    .passthrough().parse(await verified(prepared.corpusManifest));
  const source=corpus.files.find(f=>f.id===prepared.inputId);
  if(!source?.duration_eligible||!source.working_copy||source.sha256!==transcript.sourceSha256
    ||analysis.sourceSha256!==transcript.sourceSha256||analysis.transcriptSha256!==prepared.transcript.sha256)
    throw Error('Native frame inputs do not match the approved lecture.');
  const workingSource={path:resolve(root,source.working_copy.path),sha256:source.working_copy.sha256};
  await verifiedBytes(workingSource);
  const eligible=prepared.historicalPreflight.filter(c=>c.status==='eligible');
  const cuts=eligible.map((candidate,i)=>{const decision=cut.parse(candidate.decision);
    return {...decision,proposal:{...decision.proposal,rank:i+1}};});
  // Frame-only projection supplies the worker's required fields. It certifies no reframing or editorial result.
  const projection={media:analysis.media,clips:cuts.map(c=>({rank:c.proposal.rank,sourceStart:c.start,sourceEnd:c.end,qualityStatus:'ready'}))};
  const implementations=await Promise.all(['eval/iteration-02-frame-preflight.ts','stages/render.ts','stages/render-frames.py',
    'stages/render.py'].map(path=>reference(resolve(root,'prototype',path))));
  const frames=validateFrameOutcomes(await invokeFramePlanner({sourcePath:workingSource.path,plan:projection,cuts}),cuts);
  await verifiedBytes(workingSource);
  for(const value of implementations)await verifiedBytes(value);
  const words=transcript.segments.flatMap(s=>s.words);
  const candidates=prepared.historicalPreflight.map(candidate=>{
    const index=eligible.findIndex(c=>c.key===candidate.key),nativeRank=index<0?null:index+1;
    const frame=frames.clips.find(c=>c.rank===nativeRank),review=frames.reviews.find(c=>c.rank===nativeRank);
    if(frame&&words.some(w=>[frame.sourceStart,frame.sourceEnd].some(t=>w.start!+1e-7<t&&t<w.end!-1e-7)))
      throw Error('Native boundary intersects a transcript word.');
    return {...candidate,nativeRank,frameStatus:frame?'safe':review?'needs_review':'not_eligible',
      frameReason:review?.reason??null,nativeInterval:frame?{start:frame.sourceStart,end:frame.sourceEnd}:null,
      nativePassage:frame?words.filter(w=>w.end!>frame.sourceStart&&w.start!<frame.sourceEnd).map(w=>w.text).join(' '):null};
  });
  const result={schemaVersion:1,stage:'historical_sentence_pool_frame_preflight',preparation,workingSource,implementations,
    inputId:prepared.inputId,scope:'Historical 33-proposal superset; local native-frame preflight only. No new model generation, renders or Keep score.',
    candidateCount:candidates.length,sentenceEligibleCount:eligible.length,nativeFrameSafeCount:frames.clips.length,
    nativeFrameReviewCount:frames.reviews.length,frames,cuts,candidates,liveRequests:0,newEditorialKeepRate:null};
  const folder=resolve(root,'prototype/eval/iteration-02/frame-preflight');await mkdir(folder,{recursive:true,mode:0o700});
  const path=resolve(folder,`audit-${createHash('sha256').update(JSON.stringify(result)).digest('hex')}.json`);
  await publishTranscript(path,result);
  return {...await reference(path),candidateCount:candidates.length,sentenceEligible:eligible.length,
    nativeFrameSafe:frames.clips.length,nativeFrameReviews:frames.reviews};
}
async function verifiedBytes(value:z.infer<typeof ref>){if(await checksum(value.path)!==value.sha256)throw Error('Frame-preflight bytes changed; inspect evidence before continuing.');}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{if(process.argv.length!==2)throw Error('Local frame preflight takes no arguments.');console.log(JSON.stringify(await preflightHistoricalFrames()));}
  catch(error){console.error(error instanceof Error?error.message:'Local frame preflight failed. Inspect saved evidence before recovery.');process.exitCode=1;}
}
