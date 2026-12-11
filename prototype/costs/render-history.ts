import {createHash} from 'node:crypto';
import {readFile,readdir,stat} from 'node:fs/promises';
import {basename,dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {publishTranscript} from '../stages/transcript-corpus.ts';

const hash=z.string().regex(/^[a-f0-9]{64}$/),time=z.number().finite().nonnegative();
const identitySchema=z.object({schemaVersion:z.literal(1),stage:z.literal('rendering'),inputId:z.string().min(1),
  sourceSha256:hash,adapterSha256:hash,workerSha256:hash,
  spec:z.object({rank:z.number().int().positive(),sourceStart:time,sourceEnd:time,
    frameTimes:z.array(time).min(1)}).passthrough()}).passthrough();
const outputSchema=z.object({sha256:hash,frameScheduleSha256:hash,
  metadata:z.object({frameCount:z.number().int().positive(),videoDuration:time.positive(),
    fullDecode:z.literal(true)}).passthrough(),
  layoutFrames:z.object({crop:z.number().int().nonnegative(),blurred_background:z.number().int().nonnegative()}).passthrough(),
  metrics:z.object({elapsedSeconds:time,cpuSeconds:time,gpuSeconds:z.literal(0),billedUSD:z.literal(0)}).strict()}).passthrough();
const receiptSchema=z.object({identity:z.record(z.string(),z.unknown()),output:outputSchema,
  reuseSource:z.object({receiptPath:z.string().min(1),receiptSha256:hash,
    adapterSha256:hash,verificationSeconds:time}).strict().optional()}).strict();
const indexSchema=z.object({entries:z.array(z.object({inputId:z.string(),
  receiptPath:z.string(),receiptSha256:hash}).passthrough())}).passthrough();
const sha=(value:Uint8Array|string)=>createHash('sha256').update(value).digest('hex');

export function inspectRenderReceipt(value:unknown,path:string) {
  const receipt=receiptSchema.parse(value),identity=identitySchema.parse(receipt.identity);
  const key=sha(JSON.stringify(receipt.identity));
  if(basename(path)!==`${identity.inputId}-rank-${identity.spec.rank}-${key}.json`)throw new Error('Render receipt filename differs from its identity.');
  if(receipt.output.metadata.frameCount!==identity.spec.frameTimes.length
    ||receipt.output.layoutFrames.crop+receipt.output.layoutFrames.blurred_background!==receipt.output.metadata.frameCount
    ||identity.spec.sourceEnd<=identity.spec.sourceStart)throw new Error('Render receipt frame accounting is inconsistent.');
  return {receipt,identity};
}

/** Reuse keeps the original encoding metrics, so it cannot be counted as another encode. */
export function verifyRenderReuse(value:unknown,originValue:unknown,originSha256:string) {
  const receipt=receiptSchema.parse(value),origin=receiptSchema.parse(originValue);
  if(!receipt.reuseSource||origin.reuseSource)throw new Error('Reuse must point directly to an original encode.');
  if(receipt.reuseSource.receiptSha256!==originSha256
    ||origin.identity.adapterSha256!==receipt.reuseSource.adapterSha256)throw new Error('Reuse origin checksum or adapter differs.');
  const {adapterSha256:adapter,...identity}=receipt.identity;
  const {adapterSha256:oldAdapter,...oldIdentity}=origin.identity;
  hash.parse(adapter);hash.parse(oldAdapter);
  if(JSON.stringify(identity)!==JSON.stringify(oldIdentity)
    ||JSON.stringify(receipt.output)!==JSON.stringify(origin.output))throw new Error('Reused encoder identity or output differs from its origin.');
  return receipt.reuseSource.verificationSeconds;
}

export function summarizeRenderObservations(values:unknown) {
  const rows=z.array(z.object({inputId:z.string(),receiptSha256:hash,outputSha256:hash,
    kind:z.enum(['encode','verified_reuse']),elapsedSeconds:time,cpuSeconds:time,
    reuseVerificationSeconds:time,indexReferenceCount:z.number().int().nonnegative()}).passthrough()).parse(values);
  const seen=new Set<string>();
  for(const row of rows) {
    if(seen.has(row.receiptSha256))throw new Error('Duplicate receipt bytes would be counted twice.');
    seen.add(row.receiptSha256);
  }
  return [...new Set(rows.map(r=>r.inputId))].sort().map(inputId=>{
    const source=rows.filter(r=>r.inputId===inputId),encodes=source.filter(r=>r.kind==='encode');
    return {inputId,receiptCount:source.length,encodeObservations:encodes.length,
      reuseObservations:source.length-encodes.length,uniqueEncodedMediaHashes:new Set(encodes.map(r=>r.outputSha256)).size,
      recordedEncodeSeconds:encodes.reduce((n,r)=>n+r.elapsedSeconds,0),
      recordedEncodeCpuSeconds:encodes.reduce((n,r)=>n+r.cpuSeconds,0),
      recordedReuseVerificationSeconds:source.reduce((n,r)=>n+r.reuseVerificationSeconds,0),
      independentlyIndexedReceipts:source.filter(r=>r.indexReferenceCount>0).length};
  });
}

export async function inventoryRenderHistory(rootPath:string) {
  const root=resolve(rootPath),files=(await readdir(root)).filter(n=>n.endsWith('.json')).sort();
  const payloads=new Map<string,{bytes:Buffer;value:unknown}>(),references=new Map<string,{sha256:string;count:number;inputId:string}>();
  const indexes=[];
  for(const name of files) {
    const path=join(root,name),bytes=await readFile(path),value:unknown=JSON.parse(bytes.toString());
    payloads.set(path,{bytes,value});
    if(!name.startsWith('corpus-'))continue;
    const index=indexSchema.parse(value);
    if(name!==`corpus-${sha(JSON.stringify(value))}.json`)throw new Error('Render index filename/content digest differs.');
    indexes.push({path,sha256:sha(bytes),entries:index.entries.length});
    for(const entry of index.entries) {
      const target=resolve(entry.receiptPath),prior=references.get(target);
      if(prior&&(prior.sha256!==entry.receiptSha256||prior.inputId!==entry.inputId))throw new Error('Render indexes disagree about a receipt.');
      references.set(target,{sha256:entry.receiptSha256,inputId:entry.inputId,count:(prior?.count??0)+1});
    }
  }
  const observations=[];
  for(const [path,payload] of payloads) {
    if(typeof payload.value!=='object'||payload.value===null||!('identity' in payload.value)||!('output' in payload.value))continue;
    const {receipt,identity}=inspectRenderReceipt(payload.value,path),digest=sha(payload.bytes),reference=references.get(path);
    if(reference&&(reference.sha256!==digest||reference.inputId!==identity.inputId))throw new Error('Indexed render receipt was changed.');
    let reuseVerificationSeconds=0;
    if(receipt.reuseSource) {
      const originPath=resolve(receipt.reuseSource.receiptPath);
      if(dirname(originPath)!==root)throw new Error('Reuse origin lies outside the audited receipt store.');
      const origin=payloads.get(originPath);
      if(!origin)throw new Error('Reuse origin receipt is missing.');
      inspectRenderReceipt(origin.value,originPath);
      reuseVerificationSeconds=verifyRenderReuse(payload.value,origin.value,sha(origin.bytes));
    }
    let mediaPresent=false;
    try {mediaPresent=(await stat(path.replace(/\.json$/,'.mp4'))).isFile();}
    catch(error) {if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
    observations.push({inputId:identity.inputId,rank:identity.spec.rank,path,receiptSha256:digest,
      outputSha256:receipt.output.sha256,workerSha256:identity.workerSha256,
      kind:receipt.reuseSource?'verified_reuse' as const:'encode' as const,
      originReceiptPath:receipt.reuseSource?.receiptPath??null,
      elapsedSeconds:receipt.output.metrics.elapsedSeconds,cpuSeconds:receipt.output.metrics.cpuSeconds,
      reuseVerificationSeconds,indexReferenceCount:reference?.count??0,mediaPresent});
  }
  for(const path of references.keys())if(!observations.some(o=>o.path===path))throw new Error('An indexed render receipt was not audited.');
  const sources=summarizeRenderObservations(observations);
  return {schemaVersion:1,stage:'render_history_inventory',rootPath:root,
    scope:'Successful local native receipts in this directory only. Fresh receipt observations are counted separately even when video hashes match. Reuse retains original encoding metrics and only its explicit verification time is added. Not a provider invoice, new media integrity/decode check or complete failed-work cost ledger.',
    sourceCount:sources.length,receiptCount:observations.length,indexCount:indexes.length,
    encodeObservations:sources.reduce((n,s)=>n+s.encodeObservations,0),
    reuseObservations:sources.reduce((n,s)=>n+s.reuseObservations,0),
    recordedEncodeSeconds:sources.reduce((n,s)=>n+s.recordedEncodeSeconds,0),
    recordedEncodeCpuSeconds:sources.reduce((n,s)=>n+s.recordedEncodeCpuSeconds,0),
    recordedReuseVerificationSeconds:sources.reduce((n,s)=>n+s.recordedReuseVerificationSeconds,0),
    independentlyIndexedReceipts:observations.filter(o=>o.indexReferenceCount>0).length,
    mediaPresentCount:observations.filter(o=>o.mediaPresent).length,
    recordedBilledUSDFieldMeaning:'Local worker outputs contain 0; these values are not evidence of hosted charges or electricity costs.',
    unmeasured:'Failed/interrupted encodes without receipts, ordinary cache-hit verification, source frame planning, compositing outside this store and other unrecorded work remain unmeasured.',
    sources,indexes,observations};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [root,output]=process.argv.slice(2);
  if(!root||!output||process.argv.length!==4)throw new Error('Usage: node costs/render-history.ts RENDER_DIRECTORY OUTPUT.json');
  const report=await inventoryRenderHistory(root);
  await publishTranscript(output,report);
  console.log(JSON.stringify({path:resolve(output),sources:report.sourceCount,receipts:report.receiptCount,
    encodes:report.encodeObservations,reuses:report.reuseObservations}));
}
