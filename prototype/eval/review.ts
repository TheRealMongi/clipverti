import {createHash} from 'node:crypto';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {z} from 'zod';
import {clipSchema} from '../stages/selection-schema.ts';
import {checksum} from '../stages/transcription-input.ts';
import {publishTranscript} from '../stages/transcript-corpus.ts';
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const time=z.number().finite().nonnegative();
const pick=z.object({rank:z.number().int().min(1).max(5),start:time,end:time,reason:z.string().trim().min(1)}).strict();
export const blindPicksSchema=z.object({schemaVersion:z.literal(1),inputId:z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),
  sourceSha256:hash,sourceDuration:time.positive(),reviewer:z.string().trim().min(1),
  sawAppPicksBeforeSubmission:z.literal(false),submittedAt:z.iso.datetime(),picks:z.array(pick).length(5)}).strict().superRefine((v,c)=>{
  if(new Set(v.picks.map(p=>p.rank)).size!==5||v.picks.some(p=>p.end-p.start<20||p.end-p.start>90||p.end>v.sourceDuration)) c.addIssue({code:'custom',message:'Choose five ranked 20–90 second source moments.'});
  for(const [i,p] of v.picks.entries()) for(const q of v.picks.slice(i+1)) if(Math.max(0,Math.min(p.end,q.end)-Math.max(p.start,q.start))/Math.min(p.end-p.start,q.end-q.start)>=.75) c.addIssue({code:'custom',message:'Independent moments must be distinct.'});
});
export const decisionsSchema=z.object({schemaVersion:z.literal(1),inputId:z.string(),reviewer:z.string().trim().min(1),
  blindPicksSha256:hash,selectionSha256:hash,variant:z.enum(['raw_model','owner_amended']),submittedAt:z.iso.datetime(),
  decisions:z.array(z.object({rank:z.number().int().positive(),keep:z.boolean(),reason:z.string().trim().min(1)}).strict()).min(1).max(20)}).strict();
export function comparePicks(blindValue:unknown,clipsValue:unknown,decisionsValue:unknown) {
  const blind=blindPicksSchema.parse(blindValue),clips=z.array(clipSchema).min(1).max(20).parse(clipsValue),review=decisionsSchema.parse(decisionsValue);
  if(review.inputId!==blind.inputId||review.reviewer!==blind.reviewer||Date.parse(review.submittedAt)<Date.parse(blind.submittedAt)
    ||review.decisions.length!==clips.length||new Set(review.decisions.map(d=>d.rank)).size!==clips.length
    ||new Set(clips.map(c=>c.rank)).size!==clips.length||review.decisions.some(d=>!clips.some(c=>c.rank===d.rank))) throw new Error('Review identity, ordering or complete candidate coverage differs.');
  const overlap=(a:{start:number;end:number},b:{start:number;end:number})=>Math.max(0,Math.min(a.end,b.end)-Math.max(a.start,b.start))/(Math.max(a.end,b.end)-Math.min(a.start,b.start));
  // Maximum one-to-one matching: a single broad app clip cannot count twice.
  const assigned=new Map<number,number>();
  function match(editor:number,seen:Set<number>):boolean {
    for(const [app,clip] of clips.entries()) if(!seen.has(app)&&overlap(blind.picks[editor]!,clip)>=.5) {
      seen.add(app);const old=assigned.get(app);
      if(old===undefined||match(old,seen)){assigned.set(app,editor);return true;}
    }
    return false;
  }
  for(let i=0;i<blind.picks.length;i++)match(i,new Set());
  const kept=review.decisions.filter(d=>d.keep).length;
  return {inputId:blind.inputId,reviewer:blind.reviewer,variant:review.variant,kept,candidates:clips.length,
    keepRate:kept/clips.length,meetsProposedKeepTarget:kept/clips.length>=.6,
    independentTopFiveMatched:assigned.size,temporalMatchRule:'maximum one-to-one interval IoU >= 0.5; secondary metric, not keep rate',
    matches:[...assigned].map(([app,editor])=>({appRank:clips[app]!.rank,editorRank:blind.picks[editor]!.rank}))};
}
export async function saveBlindPicks(value:unknown,outputDir:string) {
  const record=blindPicksSchema.parse(value);await mkdir(outputDir,{recursive:true,mode:0o700});
  const key=createHash('sha256').update(JSON.stringify(record)).digest('hex');
  const path=resolve(outputDir,`${record.inputId}-blind-${key}.json`);await publishTranscript(path,record);
  return {path,sha256:await checksum(path)};
}
export async function evaluateReview(blindPath:string,selectionPath:string,reviewPath:string) {
  const read=async(p:string):Promise<unknown>=>JSON.parse(await readFile(p,'utf8')) as unknown;
  const blind=blindPicksSchema.parse(await read(blindPath)),review=decisionsSchema.parse(await read(reviewPath));
  const selection=z.object({inputId:z.string(),sourceSha256:hash,clips:z.array(clipSchema),ownerAmendment:z.unknown().optional()}).passthrough().parse(await read(selectionPath));
  if(await checksum(blindPath)!==review.blindPicksSha256||await checksum(selectionPath)!==review.selectionSha256
    ||selection.inputId!==blind.inputId||selection.sourceSha256!==blind.sourceSha256) throw new Error('Review does not reference these exact saved blind picks and selection.');
  if((selection.ownerAmendment!==undefined)!==(review.variant==='owner_amended')) throw new Error('Owner-amended and raw-model review variants differ.');
  return comparePicks(blind,selection.clips,review);
}

/** Require complete source coverage and score each variant separately. */
export function aggregateComparisons(values:unknown,expectedInputIds:string[],variant:'raw_model'|'owner_amended') {
  if(!expectedInputIds.length||new Set(expectedInputIds).size!==expectedInputIds.length) throw new Error('Choose unique expected review sources.');
  const rows=z.array(z.object({inputId:z.string(),variant:z.enum(['raw_model','owner_amended']),
    kept:z.number().int().nonnegative(),candidates:z.number().int().min(1).max(20)}).passthrough()).parse(values).filter(r=>r.variant===variant);
  if(new Set(rows.map(r=>r.inputId)).size!==rows.length||rows.some(r=>!expectedInputIds.includes(r.inputId)||r.kept>r.candidates)) throw new Error('Aggregate review source coverage or counts differ.');
  const missingInputIds=expectedInputIds.filter(id=>!rows.some(r=>r.inputId===id));
  if(missingInputIds.length)return {ready:false as const,variant,reviewedSources:rows.length,missingInputIds};
  const kept=rows.reduce((n,r)=>n+r.kept,0),candidates=rows.reduce((n,r)=>n+r.candidates,0);
  return {ready:true as const,variant,reviewedSources:rows.length,missingInputIds,kept,candidates,keepRate:kept/candidates,meetsProposedKeepTarget:kept/candidates>=.6};
}
