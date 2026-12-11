import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {publishTranscript} from '../stages/transcript-corpus.ts';

const hash = z.string().regex(/^[a-f0-9]{64}$/);
const amount = z.number().finite().nonnegative();
const reference = z.object({path:z.string().min(1),sha256:hash}).passthrough();
const identity = z.object({inputId:z.string().min(1),sourceSha256:hash,
  transcriptSha256:hash,analysisSha256:hash});
const usage = z.object({prompt_tokens:amount.int(),completion_tokens:amount.int(),
  cost:amount.nullable().optional()}).passthrough();
const attemptSchema = reference.extend({elapsedSeconds:amount,usage:z.unknown().optional()});
const parentSchema = identity.extend({stage:z.literal('selection'),children:z.array(reference.extend({
  kind:z.string().min(1)})).min(1)}).passthrough();
const childSchema = identity.extend({stage:z.literal('selection'),provider:z.enum(['groq','openrouter']),
  model:z.string().min(1),attempts:z.array(attemptSchema).min(1)}).passthrough();
const responseSchema = z.object({status:z.number().int().min(100).max(599),text:z.string(),
  requestSha256:hash.optional(),responseSha256:hash,elapsedSeconds:amount.optional()}).passthrough();
const sha = (value:Uint8Array|string) => createHash('sha256').update(value).digest('hex');

async function verifiedJson(ref:z.infer<typeof reference>):Promise<unknown> {
  const bytes = await readFile(ref.path);
  if(sha(bytes)!==ref.sha256)throw new Error('Selection usage evidence checksum changed.');
  return JSON.parse(bytes.toString()) as unknown;
}

/** Validate raw response evidence before consuming identifiers, tokens or reported cost. */
export function inspectSelectionResponse(value:unknown) {
  const response=responseSchema.parse(value);
  if(sha(response.text)!==response.responseSha256)throw new Error('Provider response text checksum differs.');
  let envelope:unknown;
  try {envelope=JSON.parse(response.text) as unknown;} catch {
    if(response.status===200)throw new Error('Successful selection response is not JSON.');
    envelope={};
  }
  const parsed=z.object({id:z.string().min(1).nullable().optional(),usage:z.unknown().optional()})
    .passthrough().parse(envelope);
  return {...response,providerRequestId:parsed.id??null,
    observedUsage:parsed.usage==null?null:usage.parse(parsed.usage)};
}

/** Read-only accepted-chain accounting. Missing usage stays unknown, including failed responses. */
export async function auditSelectionUsage(pipelinePath:string) {
  const bytes = await readFile(pipelinePath);
  const pipeline = z.object({entries:z.array(z.object({inputId:z.string().min(1),
    selection:reference.extend({inputId:z.string().min(1),status:z.literal('complete')})
  }).passthrough()).min(1)}).passthrough().parse(JSON.parse(bytes.toString()));
  const seenSources = new Set<string>(), seenAttempts = new Set<string>();
  const seenProviderResponses = new Set<string>(), seenWrappers = new Set<string>();
  const sources = [];
  for(const entry of pipeline.entries) {
    if(seenSources.has(entry.inputId)||entry.selection.inputId!==entry.inputId)throw new Error('Duplicate or mismatched selection source.');
    seenSources.add(entry.inputId);
    const parent = parentSchema.parse(await verifiedJson(entry.selection));
    if(parent.inputId!==entry.inputId)throw new Error('Selection source identity differs.');
    const seenKinds = new Set<string>();
    const attempts = [];
    for(const ref of parent.children) {
      if(seenKinds.has(ref.kind))throw new Error('Duplicate selection child.');
      seenKinds.add(ref.kind);
      const child = childSchema.parse(await verifiedJson(ref));
      for(const key of ['inputId','sourceSha256','transcriptSha256','analysisSha256'] as const) {
        if(child[key]!==parent[key])throw new Error('Selection child belongs to different inputs.');
      }
      for(const [index,attempt] of child.attempts.entries()) {
        const path = resolve(attempt.path);
        if(seenAttempts.has(path))throw new Error('An attempt would be counted twice.');
        seenAttempts.add(path);
        const response = inspectSelectionResponse(await verifiedJson(attempt));
        if(seenWrappers.has(attempt.sha256)||(response.providerRequestId!==null&&seenProviderResponses.has(response.providerRequestId))) {
          throw new Error('A provider response would be counted twice.');
        }
        seenWrappers.add(attempt.sha256);
        if(response.providerRequestId!==null)seenProviderResponses.add(response.providerRequestId);
        if(response.elapsedSeconds!==undefined && Math.abs(response.elapsedSeconds-attempt.elapsedSeconds)>.00001) {
          throw new Error('Attempt duration differs from its saved response.');
        }
        const observed = response.observedUsage;
        if(attempt.usage!=null) {
          const declared = usage.parse(attempt.usage);
          if(!observed||declared.prompt_tokens!==observed.prompt_tokens
            ||declared.completion_tokens!==observed.completion_tokens||(declared.cost??null)!==(observed.cost??null)) {
            throw new Error('Cached usage differs from the raw provider response.');
          }
        }
        attempts.push({childKind:ref.kind,childPath:ref.path,childSha256:ref.sha256,
          attempt:index+1,path,sha256:attempt.sha256,httpStatus:response.status,
          provider:child.provider,model:child.model,elapsedSeconds:attempt.elapsedSeconds,
          promptTokens:observed?.prompt_tokens??null,completionTokens:observed?.completion_tokens??null,
          reportedBilledUSD:observed?.cost??null});
      }
    }
    const unknownTokenAttemptCount = attempts.filter(a=>a.promptTokens===null||a.completionTokens===null).length;
    const knownPromptTokens = attempts.reduce((n,a)=>n+(a.promptTokens??0),0);
    const knownCompletionTokens = attempts.reduce((n,a)=>n+(a.completionTokens??0),0);
    sources.push({inputId:entry.inputId,selectionPath:entry.selection.path,selectionSha256:entry.selection.sha256,
      attemptCount:attempts.length,httpErrorAttemptCount:attempts.filter(a=>a.httpStatus!==200).length,
      elapsedSeconds:attempts.reduce((n,a)=>n+a.elapsedSeconds,0),knownPromptTokens,knownCompletionTokens,
      unknownTokenAttemptCount,totalPromptTokens:unknownTokenAttemptCount ? null : knownPromptTokens,
      totalCompletionTokens:unknownTokenAttemptCount ? null : knownCompletionTokens,
      unknownBilledAttemptCount:attempts.filter(a=>a.reportedBilledUSD===null).length,attempts});
  }
  return {schemaVersion:1,stage:'selection_usage_audit',scope:'Accepted selection chains, including their saved correction/error attempts. Excludes abandoned qualification and historical experiments; no inference calls or artifact edits.',
    pipelinePath:resolve(pipelinePath),pipelineSha256:sha(bytes),sources};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const path=process.argv[2];
  const output=process.argv[3];
  if(!path||process.argv.length>4)throw new Error('Usage: node costs/selection-usage.ts PIPELINE.json [OUTPUT.json]');
  const report=await auditSelectionUsage(path);
  if(output) {
    await publishTranscript(output,report);
    console.log(JSON.stringify({path:resolve(output),sources:report.sources.length,
      attempts:report.sources.reduce((n,s)=>n+s.attemptCount,0),
      unknownTokenAttempts:report.sources.reduce((n,s)=>n+s.unknownTokenAttemptCount,0)}));
  } else console.log(JSON.stringify(report,null,2));
}
