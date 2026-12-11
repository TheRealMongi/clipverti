import {createHash} from 'node:crypto';
import {readFile, mkdir} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {transcriptSchema} from '../stages/transcript-schema.ts';
import {analysisResultSchema} from '../stages/analysis-schema.ts';
import {clipSchema} from '../stages/selection-schema.ts';
import {requestBody} from '../stages/selection-request.ts';
import {sentenceRows, sentenceMessages, planSentenceWindows, preflightSentenceCandidates,
  sentenceRankingPool} from '../stages/selection-sentences.ts';
import {publishTranscript} from '../stages/transcript-corpus.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const ref = z.object({path: z.string(), sha256: hash}).strict();
const sha = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex');
async function reference(path: string) {return {path: resolve(path), sha256: sha(await readFile(path))};}
async function verified(value: z.infer<typeof ref>): Promise<unknown> {
  const bytes = await readFile(value.path);
  if (sha(bytes) !== value.sha256) throw Error('Saved lecture evidence changed; inspect it before preparing new requests.');
  return JSON.parse(bytes.toString()) as unknown;
}

/** Artifact generation only: no secret loading, transport invocation or submit mode. */
export async function prepareSentenceIteration() {
  const priorManifest = {path: resolve(root,'prototype/eval/iteration-01/manifest-e0c79d4ebdb3d496bba7b038c768101e99b29a5957225ac4b26802916867aad6.json'),
    sha256: 'bf1f6285d8cfe2788a38cbebb26095da2e154fb60cd0b53d7a7e44443053dc13'};
  const base = z.object({inputId:z.literal('ADDED-10'), transcript:ref, analysis:ref,
    corpusManifest:ref, permissionEvidence:ref}).passthrough().parse(await verified(priorManifest));
  await verified(base.corpusManifest);
  const permissionBytes = await readFile(base.permissionEvidence.path);
  if (sha(permissionBytes) !== base.permissionEvidence.sha256) throw Error('Source permission evidence changed.');
  const transcript = transcriptSchema.parse(await verified(base.transcript));
  const analysis = analysisResultSchema.parse(await verified(base.analysis));
  if (transcript.inputId !== base.inputId || analysis.inputId !== base.inputId
    || analysis.transcriptSha256 !== base.transcript.sha256 || analysis.sourceSha256 !== transcript.sourceSha256)
    throw Error('Lecture input identities do not match.');
  const auditRef = await reference(resolve(root,'prototype/eval/iteration-01/curl-recovery/completed-result-audit.json'));
  const priorAudit = z.object({resultPath:z.string(),resultSha256:hash}).passthrough().parse(await verified(auditRef));
  const priorResultRef = {path:priorAudit.resultPath,sha256:priorAudit.resultSha256};
  const priorResult = z.object({inputId:z.literal('ADDED-10'),transcriptSha256:z.literal(base.transcript.sha256),
    analysisSha256:z.literal(base.analysis.sha256),children:z.array(z.object({kind:z.string(),path:z.string(),sha256:hash}).passthrough())})
    .passthrough().parse(await verified(priorResultRef));
  const historical = [];
  const sectionRefs = priorResult.children.filter(c=>/^section-\d+$/.test(c.kind));
  if(sectionRefs.length!==11)throw Error('The completed pilot must retain eleven section results.');
  for (const child of sectionRefs) {
    const value=z.object({clips:z.array(clipSchema).length(3)}).passthrough().parse(await verified({path:child.path,sha256:child.sha256}));
    for(const clip of value.clips)historical.push({key:`${child.kind}-rank-${clip.rank}`,proposal:clip});
  }
  const preflight=preflightSentenceCandidates(transcript,analysis,historical);
  const historicalPool=sentenceRankingPool(preflight);
  const windows=await planSentenceWindows(transcript,analysis);
  const covered=new Set<number>(),requests=[];
  const folder=resolve(root,'prototype/outputs/selection/iteration-02-sentences');
  await mkdir(folder,{recursive:true,mode:0o700});
  const words=transcript.segments.flatMap(s=>s.words);
  for(const [i,window] of windows.entries()) {
    const rows=sentenceRows(transcript,window),indexes=rows.flatMap(r=>r.wordIndexes);
    const expected=words.map((w,index)=>({w,index})).filter(({w})=>w.start!<window.end&&w.end!>window.start).map(({index})=>index);
    if(indexes.length!==new Set(indexes).size||indexes.length!==expected.length||expected.some(index=>!indexes.includes(index)))
      throw Error('Sentence rows omitted or duplicated source words.');
    if(indexes.some(index=>words[index]!.start!<window.start||words[index]!.end!>window.end))
      throw Error('Prepared window intersects a source word.');
    for(const index of indexes)covered.add(index);
    const body=requestBody(sentenceMessages(transcript,analysis,3,window));
    const requestSha256=sha(JSON.stringify(body));
    const path=resolve(folder,`section-${i+1}-${requestSha256}.json`);
    await publishTranscript(path,{schemaVersion:1,stage:'offline_sentence_selection_request',profile:'sentence-v3',
      inputId:base.inputId,transcriptSha256:base.transcript.sha256,analysisSha256:base.analysis.sha256,
      window,requestSha256,body});
    requests.push({...await reference(path),requestSha256,wordCount:indexes.length,
      rowCount:rows.length,clippedStartRows:rows.filter(r=>!r.canStart).length,clippedEndRows:rows.filter(r=>!r.canEnd).length});
  }
  if(covered.size!==words.length||windows[0]?.start!==0||windows.at(-1)?.end!==transcript.durationSeconds
    ||windows.some((w,i)=>i>0&&windows[i-1]!.end-w.start<90))throw Error('Prepared contexts do not preserve full source coverage and overlap.');
  const implementations=[];
  for(const path of ['eval/prepare-sentence-iteration.ts','stages/selection-sentences.ts','stages/selection-request.ts',
    'stages/selection-sections.ts','stages/snap-cuts.ts','stages/selection-schema.ts','stages/selection-rate.ts',
    'stages/selection-tokens.py','.model-cache/selection/tokenizer.json'])implementations.push(await reference(resolve(root,'prototype',path)));
  const result={schemaVersion:1,stage:'sentence_selection_offline_preparation',profile:'sentence-v3',inputId:base.inputId,
    scope:'Exposed development preparation only; historical recheck is not a new model trial or editorial Keep score.',
    priorManifest,priorAudit:auditRef,priorResult:priorResultRef,transcript:base.transcript,analysis:base.analysis,
    permissionEvidence:base.permissionEvidence,corpusManifest:base.corpusManifest,implementations,
    sections:windows,requests,totalSourceWords:words.length,coveredSourceWords:covered.size,
    maximumInputTokens:Math.max(...windows.map(w=>w.inputTokens)),historicalSections:sectionRefs,
    historicalPreflight:preflight,historicalPool,newEditorialKeepRate:null,
    liveRequests:0,liveExecutionAvailable:false,newLiveApprovalRequired:true,
    remainingWork:'Integrate the new preparation and pre-ranking checks with a separately approved manifest-bound live runner; native-frame checks and editorial review remain required.'};
  const path=resolve(folder,`preparation-${sha(JSON.stringify(result))}.json`);
  await publishTranscript(path,result);
  return {path,sha256:sha(await readFile(path)),sections:windows.length,sourceWords:words.length,
    maximumInputTokens:result.maximumInputTokens,historicalEligible:historicalPool.eligibleCount,
    historicalFlagged:historicalPool.flaggedCount,liveRequests:0};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    if(process.argv.length!==2)throw Error('Offline preparation takes no arguments and has no submission mode.');
    console.log(JSON.stringify(await prepareSentenceIteration()));
  } catch(error){console.error(error instanceof Error?error.message:'Local sentence preparation failed. Inspect inputs before retrying.');process.exitCode=1;}
}
