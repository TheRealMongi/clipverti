import {mkdtemp,writeFile,rm,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {afterEach,expect,it} from 'vitest';
import {loadSavedSelection} from './saved-selection.ts';
const folders:string[]=[];
afterEach(async()=>{for(const folder of folders.splice(0))await rm(folder,{recursive:true,force:true});});
const sha=(text:string)=>createHash('sha256').update(text).digest('hex');
async function fixture() {
  const folder=await mkdtemp(join(tmpdir(),'saved-selection-'));folders.push(folder);
  const save=async(name:string,value:unknown)=>{const path=join(folder,name),text=JSON.stringify(value);await writeFile(path,text);return {path,sha256:sha(text)};};
  const identity={inputId:'TEST',sourceSha256:'a'.repeat(64),transcriptSha256:'b'.repeat(64),analysisSha256:'c'.repeat(64)};
  const clips=Array.from({length:10},(_,i)=>({rank:i+1,start:i*60,end:i*60+30,hookLine:`Moment ${i+1}`}));
  const text=JSON.stringify({model:'openai/gpt-oss-120b',choices:[{finish_reason:'stop',message:{content:JSON.stringify({clips})}}],usage:{}});
  const raw=await save('response.json',{requestSha256:'d'.repeat(64),status:200,text,responseSha256:sha(text)});
  const child={...identity,provider:'groq' as const,model:'openai/gpt-oss-120b',durationSeconds:1800,count:10,clips,window:{start:0,end:1800},pool:null,attempts:[raw]};
  const section=await save('section.json',child),ranking=await save('ranking.json',{...child,window:null,pool:clips});
  const parent={...identity,count:10,clips,windows:[{start:0,end:1800}],children:[{...section,kind:'section-1',provider:child.provider,model:child.model},{...ranking,kind:'ranking-1',provider:child.provider,model:child.model}]};
  const reference={...await save('parent.json',parent),inputId:'TEST'};
  return {save,identity,clips,child,parent,reference,raw};
}
it('reuses an exact historical model artifact with verified source, children and raw response',async()=>{
  const f=await fixture();expect(await loadSavedSelection(f.reference,f.identity,1800)).toMatchObject({status:'complete',clips:10,path:f.reference.path});
  const legacyParent={...f.parent,children:f.parent.children.map(({kind,path,sha256})=>({kind,path,sha256}))};
  const legacyRef={...await f.save('legacy-parent.json',legacyParent),inputId:'TEST'};
  expect(await loadSavedSelection(legacyRef,f.identity,1800)).toMatchObject({status:'complete',clips:10});
  await expect(loadSavedSelection(f.reference,{...f.identity,sourceSha256:'e'.repeat(64)},1800)).rejects.toThrow('different inputs');
  await writeFile(f.raw.path,(await readFile(f.raw.path,'utf8'))+' ');
  await expect(loadSavedSelection(f.reference,f.identity,1800)).rejects.toThrow('checksum');
});
it('rejects owner amendments, missing sections and clips unsupported by the provider response',async()=>{
  const f=await fixture();
  for(const parent of [{...f.parent,ownerAmendment:{}},{...f.parent,windows:[...f.parent.windows,{start:1800,end:1900}]}]) {
    const ref={...await f.save('changed-parent.json',parent),inputId:'TEST'};
    await expect(loadSavedSelection(ref,f.identity,1800)).rejects.toThrow();
  }
  const changed=f.clips.map(c=>({...c,hookLine:c.hookLine+' changed'}));
  const section=await f.save('changed-section.json',{...f.child,clips:changed});
  const parent={...f.parent,children:[{...section,kind:'section-1',provider:f.child.provider,model:f.child.model},f.parent.children[1]]};
  const ref={...await f.save('changed-parent.json',parent),inputId:'TEST'};
  await expect(loadSavedSelection(ref,f.identity,1800)).rejects.toThrow('provider response');
});
it('retains a verified generation rejection only before a successful correction',async()=>{
  const f=await fixture();
  for(const code of ['json_validate_failed','invalid_request']){
    const text=JSON.stringify({error:{code,type:'invalid_request_error'}});
    const rejected=await f.save('rejected.json',{requestSha256:'d'.repeat(64),status:400,text,responseSha256:sha(text)});
    const section=await f.save('section-corrected.json',{...f.child,attempts:[rejected,f.raw]});
    const parent={...f.parent,children:[{...section,kind:'section-1',provider:f.child.provider,model:f.child.model},f.parent.children[1]]};
    const ref={...await f.save('parent-corrected.json',parent),inputId:'TEST'};
    if(code==='json_validate_failed')expect(await loadSavedSelection(ref,f.identity,1800)).toMatchObject({status:'complete'});
    else await expect(loadSavedSelection(ref,f.identity,1800)).rejects.toThrow('unsupported provider error');
  }
});
