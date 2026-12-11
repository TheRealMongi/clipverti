import {createHash} from 'node:crypto';
import {mkdir, readFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {corpusIndexSchema} from './stages/analyze.ts';
import {analysisResultSchema} from './stages/analysis-schema.ts';
import {transcriptSchema} from './stages/transcript-schema.ts';
import {manifestSchema, checksum} from './stages/transcription-input.ts';
import {publishTranscript} from './stages/transcript-corpus.ts';
import {selectSections} from './stages/selection-sections.ts';
import {snapFiles} from './stages/snap-cuts.ts';
import {reframeIndex} from './stages/reframe.ts';
import {renderIndex} from './stages/render.ts';
import {publishRenderableSubset} from './stages/render-subset.ts';
import {loadSavedSelection,savedSelectionReferenceSchema} from './stages/saved-selection.ts';
const root=dirname(fileURLToPath(import.meta.url));
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const json=async(path:string):Promise<unknown>=>JSON.parse(await readFile(path,'utf8')) as unknown;
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export const runConfigSchema=z.object({schemaVersion:z.literal(1),transcriptIndexPath:z.string().min(1),analysisIndexPath:z.string().min(1),
  savedSelections:z.array(savedSelectionReferenceSchema).optional(),
  selectionWindowRevisions:z.array(z.object({inputId:z.string().min(1),firstWindowEnd:z.number().finite().positive().max(5400),reason:z.string().min(1)}).strict()).optional(),
  approvedSelectionOverrides:z.array(z.object({inputId:z.string().min(1),path:z.string().min(1),sha256:hash,reason:z.string().min(1)}).strict())}).strict();
const analysisIndexSchema=z.object({schemaVersion:z.literal(1),stage:z.literal('analysis'),transcriptIndexSha256:hash,
  completeCorpus:z.literal(true),entries:z.array(z.object({inputId:z.string(),path:z.string(),sha256:hash,transcriptSha256:hash}).passthrough()).min(1)}).strict();
const selectedSchema=z.object({inputId:z.string(),sourceSha256:hash,transcriptSha256:hash,analysisSha256:hash,
  clips:z.array(z.object({rank:z.number().int().positive(),start:z.number().nonnegative(),end:z.number().positive(),hookLine:z.string()}).strict()).min(1)}).passthrough();
export type RunMode='prepare'|'run'|'export-request';
export function assertCorpusCoverage(eligible:string[],transcripts:string[],analyses:string[],overrides:string[]) {
  for (const list of [eligible,transcripts,analyses,overrides]) if(new Set(list).size!==list.length) throw new Error('Duplicate corpus or override IDs.');
  if(!eligible.length || transcripts.length!==eligible.length || analyses.length!==eligible.length
    || eligible.some(id=>!transcripts.includes(id)||!analyses.includes(id)) || overrides.some(id=>!eligible.includes(id))) throw new Error('Pipeline must cover the entire permitted eligible corpus.');
}
export async function runCorpus(configValue:unknown,mode:RunMode) {
  const implementationSha256=await checksum(fileURLToPath(import.meta.url));
  const config=runConfigSchema.parse(configValue);
  const manifest=manifestSchema.parse(await json(resolve(root,'corpus-manifest.json')));
  await readFile(resolve(root,manifest.permission_record.split('#')[0]!));
  const transcriptIndexPath=resolve(root,config.transcriptIndexPath),analysisIndexPath=resolve(root,config.analysisIndexPath);
  const transcripts=corpusIndexSchema.parse(await json(transcriptIndexPath));
  const analyses=analysisIndexSchema.parse(await json(analysisIndexPath));
  const eligible=manifest.files.filter(f=>f.duration_eligible);
  assertCorpusCoverage(eligible.map(f=>f.id),transcripts.entries.map(t=>t.inputId),analyses.entries.map(a=>a.inputId),config.approvedSelectionOverrides.map(o=>o.inputId));
  const revisions=config.selectionWindowRevisions??[];
  const savedSelections=config.savedSelections??[];
  if(new Set(savedSelections.map(r=>r.inputId)).size!==savedSelections.length||savedSelections.some(r=>!eligible.some(e=>e.id===r.inputId))) throw new Error('Saved selections must identify distinct eligible sources.');
  if(new Set(revisions.map(r=>r.inputId)).size!==revisions.length||revisions.some(r=>!eligible.some(e=>e.id===r.inputId))) throw new Error('Window revisions must identify distinct eligible sources.');
  if(analyses.transcriptIndexSha256!==await checksum(transcriptIndexPath)) throw new Error('Analysis and transcript corpus indexes differ.');
  const inputs=[];
  // Validate all source and saved stages before spending on selection or encoding.
  for(const source of eligible) {
    const t=transcripts.entries.find(e=>e.inputId===source.id)!,a=analyses.entries.find(e=>e.inputId===source.id)!;
    if(await checksum(t.path)!==t.sha256||await checksum(a.path)!==a.sha256||await checksum(source.path)!==source.sha256) throw new Error(`Pipeline source or saved artifact changed: ${source.id}.`);
    if(source.working_copy && await checksum(resolve(root,'..',source.working_copy.path))!==source.working_copy.sha256) throw new Error('Pipeline working copy changed.');
    const transcript=transcriptSchema.parse(await json(t.path)),analysis=analysisResultSchema.parse(await json(a.path));
    if(t.sourceSha256!==source.sha256||transcript.inputId!==source.id||analysis.inputId!==source.id
      ||transcript.sourceSha256!==source.sha256||analysis.sourceSha256!==source.sha256||a.transcriptSha256!==t.sha256
      ||analysis.transcriptSha256!==t.sha256||analysis.durationSeconds!==transcript.durationSeconds
      ||transcript.segments.flatMap(s=>s.words).some(w=>w.start===null||w.end===null||w.speaker===null)) throw new Error('Pipeline stage identities or reviewed coverage differ.');
    const override=config.approvedSelectionOverrides.find(o=>o.inputId===source.id);
    if(override) {
      if(await checksum(resolve(root,override.path))!==override.sha256) throw new Error('Approved selection override changed.');
      const selected=selectedSchema.parse(await json(resolve(root,override.path)));
      if(selected.inputId!==source.id||selected.sourceSha256!==source.sha256||selected.transcriptSha256!==t.sha256||selected.analysisSha256!==a.sha256) throw new Error('Approved override belongs to different inputs.');
    }
    const reference=savedSelections.find(r=>r.inputId===source.id);
    const savedSelection=reference?await loadSavedSelection(reference,{inputId:source.id,sourceSha256:source.sha256,transcriptSha256:t.sha256,analysisSha256:a.sha256},transcript.durationSeconds):undefined;
    inputs.push({source,t,a,override,savedSelection});
  }
  const folder=resolve(root,'outputs/pipeline');await mkdir(folder,{recursive:true,mode:0o700});
  const entries:Record<string,unknown>[]=[];
  const save=async()=>{
    const value={schemaVersion:1,stage:'pipeline',mode,requestedFullCorpus:true,config,
      transcriptIndexSha256:await checksum(transcriptIndexPath),analysisIndexSha256:await checksum(analysisIndexPath),
      implementationSha256,
      attemptedFullCorpus:entries.length===inputs.length&&entries.every(e=>e.status==='rendered'||e.status==='needs_boundary_review'),
      completeCorpus:entries.length===inputs.length&&entries.every(e=>e.status==='rendered'),entries};
    const path=resolve(folder,`corpus-${digest(value)}.json`);await publishTranscript(path,value);
    return {path,videos:entries.length,completeCorpus:value.completeCorpus};
  };
  for(const input of inputs) {
    process.stderr.write(`${input.source.id}: validating saved stages and ${mode==='prepare'?'preparing':'resuming'} selection.\n`);
    if(mode==='prepare'&&input.savedSelection) {
      entries.push({inputId:input.source.id,status:'prepared',savedSelection:input.savedSelection});continue;
    }
    const selection=input.savedSelection??await selectSections({transcriptPath:input.t.path,analysisPath:input.a.path,outputDir:resolve(root,'outputs/selection'),
      dryRun:mode==='prepare',...(mode==='export-request'?{exportRequest:true}:{}),
      ...(revisions.some(r=>r.inputId===input.source.id)?{firstWindowEnd:revisions.find(r=>r.inputId===input.source.id)!.firstWindowEnd}:{})});
    if(selection.status==='prepared') {entries.push({inputId:input.source.id,status:'prepared',selection});continue;}
    if(selection.status!=='complete') {entries.push({inputId:input.source.id,status:selection.status,selection});return {...await save(),pending:selection};}
    const raw=await snapFiles({transcriptPath:input.t.path,analysisPath:input.a.path,selectionPath:selection.path,outputDir:resolve(root,'outputs/snapping')});
    const active=input.override?await snapFiles({transcriptPath:input.t.path,analysisPath:input.a.path,selectionPath:resolve(root,input.override.path),outputDir:resolve(root,'outputs/snapping')}):raw;
    const rawSelection=selectedSchema.parse(await json(selection.path));
    const activeSelection=input.override?selectedSchema.parse(await json(resolve(root,input.override.path))):rawSelection;
    const ownerChangedRanks=rawSelection.clips.filter(c=>!activeSelection.clips.some(a=>JSON.stringify(a)===JSON.stringify(c))).map(c=>c.rank);
    const base={inputId:input.source.id,selection,rawSnapping:raw,activeSnapping:active,
      approvedOverride:input.override??null,ownerChangedRanks,
      evaluationNote:'Report unmodified model picks separately from owner-amended picks; do not pool their keep rates.'};
    const subset=active.reviewCount?await publishRenderableSubset(active.path,folder):null;
    if(active.reviewCount&&!subset) {entries.push({...base,status:'needs_boundary_review',renderedCount:0,originalCandidateCount:rawSelection.clips.length});await save();continue;}
    const renderInput=subset??active;
    const snapIndex={schemaVersion:1,stage:'snapping',completeCorpus:false,entries:[{inputId:input.source.id,path:renderInput.path,sha256:renderInput.sha256,
      transcriptPath:input.t.path,transcriptSha256:input.t.sha256,analysisPath:input.a.path,analysisSha256:input.a.sha256}]};
    const snapIndexPath=resolve(folder,`${input.source.id}-snapping-${digest(snapIndex)}.json`);await publishTranscript(snapIndexPath,snapIndex);
    const reframed=await reframeIndex(snapIndexPath);
    const rendered=await renderIndex(reframed.path,snapIndexPath);
    entries.push({...base,status:active.reviewCount||rendered.reviewCount?'needs_boundary_review':'rendered',renderedCount:rendered.clips,frameReviewCount:rendered.reviewCount,originalCandidateCount:rawSelection.clips.length,renderSubset:subset,reframing:reframed,rendering:rendered});await save();
  }
  return save();
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    const [flag,path]=process.argv.slice(2);
    if(!path||process.argv.length!==4||!['--prepare','--run','--export-request'].includes(flag??'')) throw new Error('Expected --prepare|--run|--export-request RUN_CONFIG.json.');
    console.log(JSON.stringify(await runCorpus(await json(resolve(path)),flag!.slice(2) as RunMode)));
  } catch(e) {console.error(e instanceof Error?e.message:'Pipeline failed.');process.exitCode=1;}
}
