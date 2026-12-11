import {mkdtemp,writeFile,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {afterEach,expect,it} from 'vitest';
import {pipelineFixture} from './selection-sentence-pipeline.fixture.ts';
import {createSentenceProviderAdapter,sentenceProviderImplementationReferences,sentenceProviderManifestSchema} from './selection-sentence-provider-adapter.ts';
import {sentenceMessages,sentenceRankingMessages,sentenceRankingContextMessages,planSentenceWindows} from './selection-sentences.ts';
import {requestBody,selectClips,type Transport} from './selection-request.ts';
import {runSentencePipeline,type SentencePipelineCut} from './selection-sentence-pipeline.ts';
import {clipSchema} from './selection-schema.ts';

const folders:string[]=[];
afterEach(async()=>{for(const dir of folders.splice(0))await rm(dir,{recursive:true,force:true});});
const sha=(bytes:string|Buffer)=>createHash('sha256').update(bytes).digest('hex');
const clips=()=>[5,40,75].map((start,i)=>({start,end:start+25,rank:i+1,hookLine:`Point ${i+1}`}));
const envelope=(value:unknown)=>({status:200,text:JSON.stringify({id:'fixture-groq-request',model:'openai/gpt-oss-120b',
  choices:[{finish_reason:'stop',message:{content:typeof value==='string'?value:JSON.stringify(value)}}],
  usage:{prompt_tokens:100,completion_tokens:20,total_tokens:120}})});
async function fixture(maxProviderAttempts=4){
  const folder=await mkdtemp(join(tmpdir(),'clipverti-sentence-provider-'));folders.push(folder);
  const f=pipelineFixture();
  const save=async(name:string,value:unknown)=>{const path=join(folder,name),bytes=JSON.stringify(value);await writeFile(path,bytes);return {path,sha256:sha(bytes)};};
  const transcript=await save('transcript.json',f.transcript);f.analysis.transcriptSha256=transcript.sha256;
  const analysis=await save('analysis.json',f.analysis);
  const tariff=await save('tariff.json',{provider:'groq',model:'openai/gpt-oss-120b',contextWindowTokens:131072,
    inputNanodollarsPerToken:150,outputNanodollarsPerToken:600});
  const permissionEvidence=await save('permission.json',{source:'TEST',approvedBy:'synthetic fixture owner',scope:'simulated requests only'});
  const window={start:0,end:300};const messages=sentenceMessages(f.transcript,f.analysis,3,window);
  const bodySha=sha(JSON.stringify(requestBody(messages)));
  const manifest=await save('manifest.json',{schemaVersion:1,stage:'sentence_selection_provider_manifest',profile:'sentence-v3',
    provider:'groq',model:'openai/gpt-oss-120b',inputId:'TEST',transcript,analysis,tariff,permissionEvidence,
    implementations:await sentenceProviderImplementationReferences(),sections:[{...window,requestSha256:bodySha}],
    maxProviderAttempts,ceilingNanodollars:750_000_000,perAttemptNanodollars:20_889_600});
  const approval=await save('approval.json',{schemaVersion:1,stage:'sentence_selection_execution_approval',approved:true,
    approvedBy:'owner',approvedAt:'2026-12-03T00:00:00Z',manifestSha256:manifest.sha256,provider:'groq',
    maxProviderAttempts,ceilingNanodollars:750_000_000});
  return {...f,folder,manifest,approval,messages,context:{kind:'section' as const,ordinal:1,count:3,window}};
}
it('prepares the exact new section prompt offline and refuses execution without detached authority',async()=>{
  const f=await fixture();let calls=0;
  const adapter=await createSentenceProviderAdapter(f.manifest,{transport:async()=>{calls++;return envelope({clips:clips()});}});
  const p=await adapter.prepare(f.messages,f.context),record=JSON.parse(await readFile(p.path,'utf8'));
  expect(record.identity.sectionMessages).toBe(true);expect(record.body).toEqual(requestBody(f.messages));
  await expect(adapter.request(f.messages,f.context)).rejects.toThrow('owner approval');expect(calls).toBe(0);
  await expect(selectClips({transcriptPath:JSON.parse(await readFile(f.manifest.path,'utf8')).transcript.path,
    analysisPath:JSON.parse(await readFile(f.manifest.path,'utf8')).analysis.path,outputDir:join(f.folder,'bad'),
    dryRun:true,sectionMessages:f.messages})).rejects.toThrow('require a source window');
});
it('pins a ranking-only pool/body, blocks generation and counts its sole correction',async()=>{
  const f=await fixture(2);let calls=0;const base=JSON.parse(await readFile(f.manifest.path,'utf8'));
  const pool=Array.from({length:10},(_,i)=>({start:i,end:i+40,rank:i+1,hookLine:`Fixed measured point ${i}`})).map(clip=>clipSchema.parse(clip));
  const poolPath=join(f.folder,'fixed-pool.json'),poolBytes=JSON.stringify(pool);await writeFile(poolPath,poolBytes);
  const messages=sentenceRankingMessages(f.transcript,f.analysis,pool,10);
  const manifest={...base,sections:[],rankingOnly:{pool:{path:poolPath,sha256:sha(poolBytes)},count:10,requestSha256:sha(JSON.stringify(requestBody(messages)))}};
  const bytes=JSON.stringify(manifest);await writeFile(f.manifest.path,bytes);const manifestRef={path:f.manifest.path,sha256:sha(bytes)};
  const context={kind:'ranking' as const,ordinal:1,count:10,pool};
  const transport:Transport=async()=>{calls++;return calls===1?envelope('not json'):envelope({clips:pool});};
  const unapproved=await createSentenceProviderAdapter(manifestRef,{transport});
  expect((await unapproved.prepare(messages,context)).status).toBe('prepared');
  await expect(unapproved.request(messages,context)).rejects.toThrow('owner approval');
  await expect(unapproved.prepare(f.messages,f.context)).rejects.toThrow('Ranking-only');
  await expect(unapproved.prepare(messages,{...context,pool:[...pool].reverse()})).rejects.toThrow('Ranking-only');
  await expect(unapproved.prepare(messages,{...context,count:9})).rejects.toThrow('Ranking-only');expect(calls).toBe(0);
  const approvalBytes=JSON.stringify({schemaVersion:1,stage:'sentence_selection_execution_approval',approved:true,
    approvedBy:'owner',approvedAt:'2026-12-03T00:00:00Z',manifestSha256:manifestRef.sha256,provider:'groq',
    maxProviderAttempts:2,ceilingNanodollars:750_000_000});
  await writeFile(f.approval.path,approvalBytes);
  const adapter=await createSentenceProviderAdapter(manifestRef,{approval:{path:f.approval.path,sha256:sha(approvalBytes)},transport});
  expect(await adapter.request(messages,context)).toEqual({clips:pool});expect(calls).toBe(2);
  expect(await adapter.request(messages,context)).toEqual({clips:pool});expect(calls).toBe(2);
  expect((await readdir(join(adapter.executionFolder,'budget'))).filter(n=>n.startsWith('reservation-'))).toHaveLength(2);
  await writeFile(poolPath,JSON.stringify([...pool].reverse()));
  await expect(adapter.request(messages,context)).rejects.toThrow('evidence changed');expect(calls).toBe(2);
});
it('rejects a manifest with neither request mode or both ranking-only and generation',async()=>{
  const f=await fixture(),base=JSON.parse(await readFile(f.manifest.path,'utf8'));
  expect(()=>sentenceProviderManifestSchema.parse({...base,sections:[]})).toThrow('Choose section generation');
  expect(()=>sentenceProviderManifestSchema.parse({...base,rankingOnly:{pool:base.transcript,count:10,requestSha256:'a'.repeat(64)}})).toThrow('Choose section generation');
});

it('binds outside ranking context to a new manifest and refuses changed or omitted context',async()=>{
  const f=await fixture();let calls=0;const base=JSON.parse(await readFile(f.manifest.path,'utf8'));
  const policy={beforeSeconds:0,afterSeconds:20};
  const bytes=JSON.stringify({...base,rankingContext:policy});await writeFile(f.manifest.path,bytes);
  const manifestRef={path:f.manifest.path,sha256:sha(bytes)},pool=clips();
  const messages=sentenceRankingContextMessages(f.transcript,f.analysis,pool,3,policy);
  const context={kind:'ranking' as const,ordinal:1,count:3,pool};
  const adapter=await createSentenceProviderAdapter(manifestRef,{transport:async()=>{calls++;return envelope({clips:pool});}});
  expect((await adapter.prepare(messages,context)).status).toBe('prepared');
  await expect(adapter.prepare(sentenceRankingMessages(f.transcript,f.analysis,pool,3),context)).rejects.toThrow('ranking differs');
  await expect(adapter.prepare(sentenceRankingContextMessages(f.transcript,f.analysis,pool,3,
    {...policy,afterSeconds:10}),context)).rejects.toThrow('ranking differs');
  await expect(adapter.request(messages,context)).rejects.toThrow('owner approval');
  const stale=await createSentenceProviderAdapter(manifestRef,{approval:f.approval,
    transport:async()=>{calls++;return envelope({clips:pool});}});
  await expect(stale.request(messages,context)).rejects.toThrow();expect(calls).toBe(0);
});
it('binds a current-tariff trial to its own ceiling and exact owner approval',async()=>{
  const f=await fixture();let calls=0;
  const original=JSON.parse(await readFile(f.manifest.path,'utf8'));
  const tariff={provider:'groq',model:'openai/gpt-oss-120b',contextWindowTokens:131072,
    inputNanodollarsPerToken:330,outputNanodollarsPerToken:710};
  const tariffBytes=JSON.stringify(tariff);await writeFile(original.tariff.path,tariffBytes);
  const manifest={...original,tariff:{...original.tariff,sha256:sha(tariffBytes)},
    maxProviderAttempts:32,ceilingNanodollars:1_500_000_000,perAttemptNanodollars:44_707_840};
  const bytes=JSON.stringify(manifest);await writeFile(f.manifest.path,bytes);
  const manifestRef={path:f.manifest.path,sha256:sha(bytes)};
  const transport:Transport=async()=>{calls++;return envelope({clips:clips()});};
  const stale=await createSentenceProviderAdapter(manifestRef,{approval:f.approval,transport});
  await expect(stale.request(f.messages,f.context)).rejects.toThrow();expect(calls).toBe(0);
  const approval={schemaVersion:1,stage:'sentence_selection_execution_approval',approved:true,
    approvedBy:'owner',approvedAt:'2026-12-03T00:00:00Z',manifestSha256:manifestRef.sha256,
    provider:'groq',maxProviderAttempts:32,ceilingNanodollars:1_500_000_000};
  const approvalBytes=JSON.stringify(approval);await writeFile(f.approval.path,approvalBytes);
  const adapter=await createSentenceProviderAdapter(manifestRef,{approval:{path:f.approval.path,sha256:sha(approvalBytes)},transport});
  await adapter.request(f.messages,f.context);expect(calls).toBe(1);
  const row=JSON.parse(await readFile(join(adapter.executionFolder,'budget/reservation-1.json'),'utf8'));
  expect(row.reservedNanodollars).toBe(44_707_840);
});
it('charges each malformed-output correction to the same ledger and reuses the saved success',async()=>{
  const f=await fixture();let calls=0;
  const transport:Transport=async()=>{calls++;return calls===1?envelope('not json'):envelope({clips:clips()});};
  const adapter=await createSentenceProviderAdapter(f.manifest,{approval:f.approval,transport});
  const a=await adapter.request(f.messages,f.context),b=await adapter.request(f.messages,f.context);
  expect(a).toEqual(b);expect(calls).toBe(2);
  const rows=(await readdir(join(adapter.executionFolder,'budget'))).filter(n=>n.startsWith('reservation-'));
  expect(rows).toHaveLength(2);
  const reservations=await Promise.all(rows.map(async name=>JSON.parse(await readFile(join(adapter.executionFolder,'budget',name),'utf8'))));
  expect(reservations.reduce((n,r)=>n+r.reservedNanodollars,0)).toBe(41_779_200);
  expect(adapter.evidence()).toHaveLength(2);
});
it('keeps uncertain submissions reserved and refuses a second transport attempt',async()=>{
  const f=await fixture();let calls=0;
  const adapter=await createSentenceProviderAdapter(f.manifest,{approval:f.approval,transport:async()=>{calls++;throw Error('fixture uncertain outcome');}});
  await expect(adapter.request(f.messages,f.context)).rejects.toThrow('No automatic retry');
  await expect(adapter.request(f.messages,f.context)).rejects.toThrow('automatic resubmission');expect(calls).toBe(1);
  expect((await readdir(join(adapter.executionFolder,'budget'))).filter(n=>n.startsWith('reservation-'))).toHaveLength(1);
});
it('blocks an unreserved malformed-output repair when the approved attempt limit is exhausted',async()=>{
  const f=await fixture(1);let calls=0;
  const adapter=await createSentenceProviderAdapter(f.manifest,{approval:f.approval,transport:async()=>{calls++;return envelope('not json');}});
  await expect(adapter.request(f.messages,f.context)).rejects.toThrow('allowance exhausted');expect(calls).toBe(1);
});
it('rejects altered prompts, out-of-plan windows and changed source artifacts before submitting',async()=>{
  const f=await fixture();let calls=0;
  const adapter=await createSentenceProviderAdapter(f.manifest,{approval:f.approval,transport:async()=>{calls++;return envelope({clips:clips()});}});
  const changed=structuredClone(f.messages);changed[0]!.content+=' changed';
  await expect(adapter.request(changed,f.context)).rejects.toThrow('prompt differs');
  await expect(adapter.request(f.messages,{...f.context,window:{start:1,end:300}})).rejects.toThrow('outside the approved plan');
  const manifest=JSON.parse(await readFile(f.manifest.path,'utf8'));await writeFile(manifest.transcript.path,'changed transcript');
  await expect(adapter.request(f.messages,f.context)).rejects.toThrow('evidence changed');expect(calls).toBe(0);
});
it('does not switch provider after HTTP failures and detects corrupted saved response evidence',async()=>{
  const f=await fixture();let calls=0;
  const adapter=await createSentenceProviderAdapter(f.manifest,{approval:f.approval,transport:async()=>{calls++;return {status:503,text:'fixture unavailable'};}});
  await expect(adapter.request(f.messages,f.context)).rejects.toThrow('HTTP 503');expect(calls).toBe(1);
  const g=await fixture();let successfulCalls=0;
  const good=await createSentenceProviderAdapter(g.manifest,{approval:g.approval,transport:async()=>{successfulCalls++;return envelope({clips:clips()});}});
  await good.request(g.messages,g.context);
  const response=join(dirname(good.evidence()[0]!.path),'attempt-1-response.json');
  const saved=JSON.parse(await readFile(response,'utf8'));saved.text='changed';await writeFile(response,JSON.stringify(saved));
  await expect(good.request(g.messages,g.context)).rejects.toThrow('checksum differs');expect(successfulCalls).toBe(1);
});
it('connects the complete mocked pipeline without leaking planning metadata into section bodies',async()=>{
  const f=await fixture(32),manifest=JSON.parse(await readFile(f.manifest.path,'utf8'));
  const windows=await planSentenceWindows(f.transcript,f.analysis,async bodies=>bodies.map(()=>100));
  manifest.sections=windows.map(w=>({start:w.start,end:w.end,
    requestSha256:sha(JSON.stringify(requestBody(sentenceMessages(f.transcript,f.analysis,3,{start:w.start,end:w.end}))))}));
  const manifestBytes=JSON.stringify(manifest);await writeFile(f.manifest.path,manifestBytes);f.manifest.sha256=sha(manifestBytes);
  const approval=JSON.parse(await readFile(f.approval.path,'utf8'));approval.manifestSha256=f.manifest.sha256;
  const approvalBytes=JSON.stringify(approval);await writeFile(f.approval.path,approvalBytes);f.approval.sha256=sha(approvalBytes);
  let calls=0;
  const adapter=await createSentenceProviderAdapter(f.manifest,{approval:f.approval,transport:async body=>{
    calls++;const data=JSON.parse(body.messages[1]!.content);
    expect(Object.keys(data.window).sort()).toEqual(['end','start']);
    return envelope({clips:[5,35,65].map((offset,i)=>({start:data.window.start+offset,end:data.window.start+offset+25,
      rank:i+1,hookLine:`Point ${data.window.start}-${i}`}))});
  }});
  const nativeFrames=async(cuts:SentencePipelineCut[])=>({
    width:640,height:360,sourceFrameCount:10000,sourceOriginSeconds:0,reviews:[],clips:cuts.map(c=>({rank:c.proposal.rank,
      sourceStart:c.start,sourceEnd:c.end,frameTimes:Array.from({length:c.end-c.start},(_,i)=>c.start+i),
      endBoundaryFrame:c.end,sourceFirstFrame:c.start,sourceEndFrameExclusive:c.end}))});
  const result=await runSentencePipeline(f.transcript,f.analysis,{request:adapter.request,nativeFrames,
    maxExecutorCalls:32,counter:async bodies=>bodies.map(()=>100)});
  expect(result.proposalCount).toBe(windows.length*3);expect(calls).toBe(windows.length);
  expect(result.status).toBe('insufficient_candidates');
  await runSentencePipeline(f.transcript,f.analysis,{request:adapter.request,nativeFrames,maxExecutorCalls:32,counter:async bodies=>bodies.map(()=>100)});
  expect(calls).toBe(windows.length);
},15_000); // Two full passes verify durable request/response reuse; all assertions remain active.
it('uses the exact supplied ranking pool with the same bounded request engine',async()=>{
  const f=await fixture();let calls=0;
  const adapter=await createSentenceProviderAdapter(f.manifest,{approval:f.approval,transport:async body=>{
    calls++;const data=JSON.parse(body.messages[1]!.content);expect(data.candidates).toHaveLength(3);
    return envelope({clips:data.candidates.map((c:{start:number;end:number;rank:number;hookLine:string})=>
      ({start:c.start,end:c.end,rank:c.rank,hookLine:c.hookLine}))});
  }});
  const pool=clips(),messages=sentenceRankingMessages(f.transcript,f.analysis,pool,3);
  expect(await adapter.request(messages,{kind:'ranking',ordinal:1,count:3,pool})).toEqual({clips:pool});expect(calls).toBe(1);
});
