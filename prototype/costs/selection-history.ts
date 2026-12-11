import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {publishTranscript} from '../stages/transcript-corpus.ts';
import {inspectSelectionResponse} from './selection-usage.ts';

const hash=z.string().regex(/^[a-f0-9]{64}$/), amount=z.number().finite().nonnegative();
const provider=z.enum(['groq','openrouter','unknown']);
const itemSchema=z.object({path:z.string().min(1),sha256:hash,responseSha256:hash,
  providerRequestId:z.string().min(1).nullable(),requestSha256:hash.nullable(),
  inputId:z.string().min(1).nullable(),provider,acceptedChain:z.boolean(),
  httpStatus:z.number().int().min(100).max(599),elapsedSeconds:amount,
  promptTokens:amount.int().nullable(),completionTokens:amount.int().nullable(),
  reportedBilledUSD:amount.nullable(),requestMetadataSha256:hash.nullable()}).strict();
const sha=(value:Uint8Array|string)=>createHash('sha256').update(value).digest('hex');

/** Provider IDs identify responses. Without an ID, only identical wrapper bytes are collapsed. */
export function groupSelectionHistory(values:unknown) {
  const items=z.array(itemSchema).parse(values);
  const groups=new Map<string,z.infer<typeof itemSchema>[]>(),paths=new Set<string>();
  for(const item of items) {
    if(paths.has(item.path))throw new Error('Historical file path was listed twice.');
    paths.add(item.path);
    const key=item.providerRequestId===null?`unidentified-wrapper:${item.sha256}`:`provider-id:${item.providerRequestId}`;
    const aliases=groups.get(key)??[];
    if(aliases.length) {
      const first=aliases[0]!;
      for(const field of ['responseSha256','httpStatus','promptTokens','completionTokens','reportedBilledUSD'] as const) {
        if(first[field]!==item[field])throw new Error('Conflicting evidence under one provider response ID.');
      }
      const knownProviders=new Set([...aliases,item].map(a=>a.provider).filter(p=>p!=='unknown'));
      if(knownProviders.size>1)throw new Error('Provider identity differs between response aliases.');
    }
    aliases.push(item);groups.set(key,aliases);
  }
  return [...groups.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([key,aliases])=>{
    const first=aliases[0]!;
    const canonical=aliases.find(a=>a.acceptedChain)??first;
    return {key,providerRequestId:first.providerRequestId,
      responseSha256:first.responseSha256,httpStatus:first.httpStatus,
      provider:aliases.find(a=>a.provider!=='unknown')?.provider??'unknown',
      inputIds:[...new Set(aliases.flatMap(a=>a.inputId===null?[]:[a.inputId]))].sort(),
      acceptedChain:aliases.some(a=>a.acceptedChain),canonicalPath:canonical.path,
      elapsedSeconds:canonical.elapsedSeconds,
      promptTokens:first.promptTokens,completionTokens:first.completionTokens,
      reportedBilledUSD:first.reportedBilledUSD,aliases};
  });
}

export async function inventorySelectionHistory(rootPath:string,summaryPath:string) {
  const summary=z.object({evidencePath:z.string(),evidenceSha256:hash}).passthrough()
    .parse(JSON.parse(await readFile(summaryPath,'utf8')));
  const acceptedBytes=await readFile(summary.evidencePath);
  if(sha(acceptedBytes)!==summary.evidenceSha256)throw new Error('Accepted usage audit changed.');
  const accepted=z.object({sources:z.array(z.object({inputId:z.string(),attempts:z.array(
    z.object({path:z.string(),sha256:hash,provider:z.enum(['groq','openrouter'])}).passthrough())
  }).passthrough())}).passthrough().parse(JSON.parse(acceptedBytes.toString()));
  const acceptedPaths=new Map<string,{sha256:string;provider:'groq'|'openrouter';inputId:string}>();
  for(const source of accepted.sources)for(const attempt of source.attempts) {
    if(acceptedPaths.has(resolve(attempt.path)))throw new Error('Accepted reference was listed twice.');
    acceptedPaths.set(resolve(attempt.path),{sha256:attempt.sha256,provider:attempt.provider,inputId:source.inputId});
  }
  const files:string[]=[];
  async function walk(directory:string):Promise<void> {
    for(const entry of await readdir(directory,{withFileTypes:true})) {
      const path=join(directory,entry.name);
      if(entry.isDirectory())await walk(path);
      else if(entry.isFile()&&/^attempt-\d+-response\.json$/.test(entry.name))files.push(path);
    }
  }
  await walk(resolve(rootPath));files.sort();
  const visitedAccepted=new Set<string>(),items=[];
  for(const path of files) {
    const bytes=await readFile(path),digest=sha(bytes),saved=acceptedPaths.get(path);
    if(saved&&saved.sha256!==digest)throw new Error('Accepted response evidence changed.');
    if(saved)visitedAccepted.add(path);
    const response=inspectSelectionResponse(JSON.parse(bytes.toString()));
    if(response.elapsedSeconds===undefined)throw new Error('Historical response has no measured duration.');
    let inputId:string|null=saved?.inputId??null;
    let declaredProvider:'groq'|'openrouter'|'unknown'=saved?.provider??'unknown';
    let requestMetadataSha256:string|null=null;
    try {
      const metadataBytes=await readFile(join(dirname(path),'request.json'));
      requestMetadataSha256=sha(metadataBytes);
      const metadata=z.object({identity:z.object({inputId:z.string().min(1),
        provider:z.enum(['groq','openrouter']).optional()}).passthrough()}).passthrough()
        .parse(JSON.parse(metadataBytes.toString()));
      if(saved&&(metadata.identity.inputId!==saved.inputId
        ||metadata.identity.provider!==undefined&&metadata.identity.provider!==saved.provider)) {
        throw new Error('Request metadata differs from accepted attribution.');
      }
      inputId=metadata.identity.inputId;
      declaredProvider=metadata.identity.provider??declaredProvider;
    } catch(error) {
      if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;
    }
    items.push({path,sha256:digest,responseSha256:response.responseSha256,
      providerRequestId:response.providerRequestId,requestSha256:response.requestSha256??null,
      inputId,provider:declaredProvider,acceptedChain:!!saved,httpStatus:response.status,
      elapsedSeconds:response.elapsedSeconds,promptTokens:response.observedUsage?.prompt_tokens??null,
      completionTokens:response.observedUsage?.completion_tokens??null,
      reportedBilledUSD:response.observedUsage?.cost??null,requestMetadataSha256});
  }
  if(visitedAccepted.size!==acceptedPaths.size)throw new Error('Historical scan did not cover every accepted attempt.');
  const groups=groupSelectionHistory(items),additional=groups.filter(g=>!g.acceptedChain);
  return {schemaVersion:1,stage:'selection_history_inventory',
    scope:'Saved attempt-N-response.json wrappers under the selection root only; not an account-wide usage invoice. Identifier-less groups are evidence observations, not proven unique billable requests. No API calls or accepted artifact edits.',
    rootPath:resolve(rootPath),acceptedAuditPath:resolve(summary.evidencePath),acceptedAuditSha256:summary.evidenceSha256,
    savedFileCount:items.length,responseObservationCount:groups.length,
    identifiedResponseCount:groups.filter(g=>g.providerRequestId!==null).length,
    unidentifiedResponseObservations:groups.filter(g=>g.providerRequestId===null).length,
    duplicateEvidenceFileCount:items.length-groups.length,
    acceptedResponseObservationCount:groups.filter(g=>g.acceptedChain).length,
    additionalResponseObservationCount:additional.length,
    knownPromptTokens:groups.reduce((n,g)=>n+(g.promptTokens??0),0),
    knownCompletionTokens:groups.reduce((n,g)=>n+(g.completionTokens??0),0),
    additionalKnownPromptTokens:additional.reduce((n,g)=>n+(g.promptTokens??0),0),
    additionalKnownCompletionTokens:additional.reduce((n,g)=>n+(g.completionTokens??0),0),
    unknownTokenResponseObservations:groups.filter(g=>g.promptTokens===null||g.completionTokens===null).length,
    unknownBilledResponseObservations:groups.filter(g=>g.reportedBilledUSD===null).length,
    reportedZeroCostResponses:groups.filter(g=>g.reportedBilledUSD===0).length,groups};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [root,summary,output]=process.argv.slice(2);
  if(!root||!summary||!output||process.argv.length!==5)throw new Error('Usage: node costs/selection-history.ts ROOT ACCEPTED_SUMMARY.json OUTPUT.json');
  const report=await inventorySelectionHistory(root,summary);
  await publishTranscript(output,report);
  console.log(JSON.stringify({path:resolve(output),savedFiles:report.savedFileCount,
    responseObservations:report.responseObservationCount,duplicateFiles:report.duplicateEvidenceFileCount,
    additionalObservations:report.additionalResponseObservationCount}));
}
