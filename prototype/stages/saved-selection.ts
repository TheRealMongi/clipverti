import {readFile} from 'node:fs/promises';
import {z} from 'zod';
import {checksum} from './transcription-input.ts';
import {clipSchema, validateCandidates} from './selection-schema.ts';
import {createHash} from 'node:crypto';
import {isGroqJSONGenerationFailure} from './selection-errors.ts';
const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const savedSelectionReferenceSchema = z.object({inputId:z.string().min(1),path:z.string().min(1),sha256:hash}).strict();
const identitySchema = z.object({inputId:z.string(),sourceSha256:hash,transcriptSha256:hash,analysisSha256:hash});
type Identity = z.infer<typeof identitySchema>;
const referenceSchema = z.object({path:z.string(),sha256:hash}).passthrough();
async function verifiedJson(reference: z.infer<typeof referenceSchema>): Promise<unknown> {
  if (await checksum(reference.path)!==reference.sha256) throw new Error('Saved selection evidence checksum differs.');
  return JSON.parse(await readFile(reference.path,'utf8')) as unknown;
}
function assertIdentity(value: Identity, expected: Identity) {
  if (Object.keys(expected).some(key=>value[key as keyof Identity]!==expected[key as keyof Identity])) throw new Error('Saved selection belongs to different inputs.');
}
/** Explicit historical model result reuse, distinct from owner amendments. No inference. */
export async function loadSavedSelection(referenceValue: unknown, expected: Identity, durationSeconds: number) {
  const reference=savedSelectionReferenceSchema.parse(referenceValue);
  if(reference.inputId!==expected.inputId)throw new Error('Saved selection reference input differs.');
  const parent=identitySchema.extend({count:z.literal(10),clips:z.array(clipSchema),ownerAmendment:z.never().optional(),
    windows:z.array(z.object({start:z.number(),end:z.number()}).passthrough()).min(1),
    children:z.array(referenceSchema.extend({kind:z.string(),provider:z.enum(['groq','openrouter']).optional(),model:z.string().optional()})).min(1)}).passthrough()
    .parse(await verifiedJson(reference));
  assertIdentity(parent,expected);validateCandidates({clips:parent.clips},durationSeconds,10);
  const kinds=new Set<string>();let finalClips:unknown;
  for(const child of parent.children) {
    if(kinds.has(child.kind))throw new Error('Duplicate saved selection child.');kinds.add(child.kind);
    const result=identitySchema.extend({provider:z.enum(['groq','openrouter']),model:z.string(),durationSeconds:z.literal(durationSeconds),
      count:z.number().int().positive(),clips:z.array(clipSchema),window:z.object({start:z.number(),end:z.number()}).nullable(),
      pool:z.array(clipSchema).nullable(),attempts:z.array(referenceSchema).min(1).max(2)}).passthrough().parse(await verifiedJson(child));
    assertIdentity(result,expected);
    if((child.provider!==undefined&&result.provider!==child.provider)||(child.model!==undefined&&result.model!==child.model))throw new Error('Saved child provider metadata differs.');
    validateCandidates({clips:result.clips},durationSeconds,result.count);
    if(result.window&&result.clips.some(c=>c.start<result.window!.start||c.end>result.window!.end))throw new Error('Saved candidate crosses its context window.');
    if(result.pool&&result.clips.some(c=>!result.pool!.some(p=>p.start===c.start&&p.end===c.end&&p.hookLine===c.hookLine)))throw new Error('Saved ranking altered its pool.');
    for(const [index,attempt] of result.attempts.entries()) {
      const response=z.object({requestSha256:hash,status:z.number().int(),text:z.string(),responseSha256:hash}).passthrough().parse(await verifiedJson(attempt));
      if(createHash('sha256').update(response.text).digest('hex')!==response.responseSha256)throw new Error('Saved provider response text differs.');
      const last=index===result.attempts.length-1;
      if(response.status!==200&&!(index===0&&!last&&result.provider==='groq'&&isGroqJSONGenerationFailure(response)))throw new Error('Saved attempt has an unsupported provider error.');
      if(last) {
        const envelope=z.object({model:z.literal(result.model),choices:z.array(z.object({finish_reason:z.literal('stop'),message:z.object({content:z.string()}).passthrough()}).passthrough()).length(1),
          usage:z.object({cost:z.number().nonnegative().nullable().optional()}).passthrough()}).passthrough().parse(JSON.parse(response.text));
        const candidates=validateCandidates(JSON.parse(envelope.choices[0]!.message.content),durationSeconds,result.count);
        if(JSON.stringify(candidates.clips)!==JSON.stringify(result.clips))throw new Error('Saved clips differ from their provider response.');
        if(result.provider==='openrouter'&&typeof envelope.usage.cost==='number'&&envelope.usage.cost>0)throw new Error('Saved free-provider response reports a charge.');
      }
    }
    const section=child.kind.match(/^section-(\d+)$/);
    if(section) {
      const window=parent.windows[Number(section[1])-1];
      if(!window||!result.window||window.start!==result.window.start||window.end!==result.window.end)throw new Error('Saved section coverage differs.');
    } else if(/^ranking-\d+$/.test(child.kind))finalClips=result.clips;
    else throw new Error('Unknown saved selection child kind.');
  }
  if(parent.windows.some((_,i)=>!kinds.has(`section-${i+1}`))||JSON.stringify(finalClips)!==JSON.stringify(parent.clips))throw new Error('Saved selection lacks complete section or final ranking evidence.');
  return {status:'complete' as const,inputId:reference.inputId,path:reference.path,sha256:reference.sha256,clips:parent.clips.length};
}
