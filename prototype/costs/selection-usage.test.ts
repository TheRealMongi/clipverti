import {afterEach,describe,expect,it} from 'vitest';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {auditSelectionUsage} from './selection-usage.ts';

const directories:string[]=[];
afterEach(async()=>{await Promise.all(directories.splice(0).map(path=>rm(path,{recursive:true,force:true})));});
const sha=(text:string)=>createHash('sha256').update(text).digest('hex');
async function fixture(options:{duplicate?:boolean;tamper?:boolean;contradiction?:boolean;duplicateId?:boolean;copiedError?:boolean}={}) {
  const directory=await mkdtemp(join(tmpdir(),'clipverti-selection-usage-'));directories.push(directory);
  async function save(name:string,value:unknown) {
    const path=join(directory,name),text=JSON.stringify(value);await writeFile(path,text);
    return {path,sha256:sha(text)};
  }
  const attempts=[];
  for(const status of [400,200]) {
    const tokens={prompt_tokens:100,completion_tokens:20,cost:0};
    const text=JSON.stringify(status===400?{error:'malformed output'}:{id:'chatcmpl-one',usage:tokens});
    const ref=await save(`response-${status}.json`,{status,text,responseSha256:sha(text),elapsedSeconds:.25});
    if(options.tamper&&status===200)await writeFile(ref.path,'{}');
    attempts.push({...ref,elapsedSeconds:.25,usage:status===400?null:
      {...tokens,prompt_tokens:options.contradiction?101:100}});
  }
  if(options.duplicateId) {
    const last=attempts[1]!,wrapper=JSON.parse(await readFile(last.path,'utf8')) as Record<string,unknown>;
    const ref=await save('same-id-different-wrapper.json',{...wrapper,elapsedSeconds:.5});
    attempts.push({...last,...ref,elapsedSeconds:.5});
  }
  if(options.copiedError) {
    const original=attempts[0]!,text=await readFile(original.path,'utf8'),path=join(directory,'copied-error.json');
    await writeFile(path,text);attempts.push({...original,path});
  }
  const identity={inputId:'LOCAL-11',sourceSha256:'a'.repeat(64),transcriptSha256:'b'.repeat(64),analysisSha256:'c'.repeat(64)};
  const child=await save('child.json',{...identity,stage:'selection',provider:'groq',model:'test',
    attempts:options.duplicate?[...attempts,attempts[1]]:attempts});
  const parent=await save('parent.json',{...identity,stage:'selection',children:[{...child,kind:'section-1'}]});
  return (await save('pipeline.json',{entries:[{inputId:identity.inputId,selection:{...parent,inputId:identity.inputId,status:'complete'}}]})).path;
}

describe('accepted-chain selection cost evidence',()=>{
  it('keeps failed-request usage unknown while retaining successful retry tokens and zero cost',async()=>{
    const report=await auditSelectionUsage(await fixture());const row=report.sources[0]!;
    expect(row).toMatchObject({attemptCount:2,httpErrorAttemptCount:1,knownPromptTokens:100,
      knownCompletionTokens:20,unknownTokenAttemptCount:1,totalPromptTokens:null,
      totalCompletionTokens:null,unknownBilledAttemptCount:1,elapsedSeconds:.5});
    expect(row.attempts[1]!.reportedBilledUSD).toBe(0);
  });
  it('rejects duplicate attempts instead of double counting',async()=>{
    await expect(auditSelectionUsage(await fixture({duplicate:true}))).rejects.toThrow('counted twice');
  });
  it('rejects a copied provider response under a different path and wrapper',async()=>{
    await expect(auditSelectionUsage(await fixture({duplicateId:true}))).rejects.toThrow('counted twice');
  });
  it('rejects a byte-identical identifier-less error copied to another path',async()=>{
    await expect(auditSelectionUsage(await fixture({copiedError:true}))).rejects.toThrow('counted twice');
  });
  it('rejects modified response evidence',async()=>{
    await expect(auditSelectionUsage(await fixture({tamper:true}))).rejects.toThrow('checksum');
  });
  it('rejects cached token counts that disagree with raw usage',async()=>{
    await expect(auditSelectionUsage(await fixture({contradiction:true}))).rejects.toThrow('Cached usage');
  });
  it('replays the read-only audit without changing source evidence or counts',async()=>{
    const path=await fixture();
    expect(await auditSelectionUsage(path)).toEqual(await auditSelectionUsage(path));
  });
});
