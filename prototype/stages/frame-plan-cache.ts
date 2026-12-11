import {mkdir,readFile,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {publishTranscript} from './transcript-corpus.ts';
import {checksum} from './transcription-input.ts';
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const inputs=z.object({sourcePath:z.string(),sourceSha256:hash,planSha256:hash,snappingSha256:hash,
  plannerSha256:hash,workerSha256:hash,runtimeSha256:hash}).strict();
const sha=(text:string)=>createHash('sha256').update(text).digest('hex');
/** The caller verifies source bytes before reuse and validates every returned frame plan. */
export async function cachedFramePlan(identityValue:z.infer<typeof inputs>,request:unknown,
  probe:(value:unknown)=>Promise<unknown>,folder:string) {
  const identity={schemaVersion:1,...inputs.parse(identityValue),requestSha256:sha(JSON.stringify(request))};
  const key=sha(JSON.stringify(identity)),prefix=`frames-${key}-`;
  await mkdir(folder,{recursive:true,mode:0o700});
  const names=(await readdir(folder)).filter(n=>n.startsWith(prefix)&&n.endsWith('.json'));
  if(names.length>1)throw new Error('Conflicting cached frame plans; inspect their evidence before resuming.');
  if(names.length) {
    const name=names[0]!,path=resolve(folder,name),bytes=await readFile(path,'utf8');
    const digest=name.slice(prefix.length,-5);hash.parse(digest);
    if(sha(bytes)!==digest)throw new Error('Cached frame-plan checksum differs.');
    const record=z.object({identity:z.unknown(),result:z.unknown()}).strict().parse(JSON.parse(bytes));
    if(JSON.stringify(record.identity)!==JSON.stringify(identity))throw new Error('Cached frame-plan identity differs.');
    return {value:record.result,path,sha256:digest,reused:true};
  }
  const result=await probe(request);
  if(await checksum(identity.sourcePath)!==identity.sourceSha256)throw new Error('Source changed during frame planning.');
  const value={identity,result},bytes=JSON.stringify(value,null,2)+'\n',digest=sha(bytes);
  const path=resolve(folder,`${prefix}${digest}.json`);await publishTranscript(path,value);
  return {value:result,path,sha256:digest,reused:false};
}
