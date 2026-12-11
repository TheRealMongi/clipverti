import {afterEach,expect,it,vi} from 'vitest';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {pipelineFixture} from '../stages/selection-sentence-pipeline.fixture.ts';
import {scoringPolicy,scoringMessages,scoringRequestBody} from '../stages/selection-scoring.ts';
import {checksum} from '../stages/transcription-input.ts';
import {createScoringExecutor,scoringExecutionImplementations} from './selection-scoring-provider.ts';

const dirs:string[]=[];
afterEach(async()=>{vi.unstubAllEnvs();for(const p of dirs.splice(0))await rm(p,{recursive:true,force:true});});
const sha=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
async function fixture(){
  const dir=await mkdtemp(join(tmpdir(),'clipverti-score-provider-'));dirs.push(dir);
  const put=async(name:string,value:unknown)=>{const path=join(dir,name);await writeFile(path,JSON.stringify(value));return {path,sha256:await checksum(path)};};
  const f=pipelineFixture(Array.from({length:1100},(_,i)=>({text:`Point${i}.`,start:i,end:i+.5})));
  const transcript=await put('transcript.json',f.transcript);f.analysis.transcriptSha256=transcript.sha256;
  const analysis=await put('analysis.json',f.analysis);
  const pool=Array.from({length:10},(_,i)=>({id:`candidate-${i}`,clip:{start:i*100,end:i*100+30,rank:1,hookLine:`Point ${i}`},
    spec:{rank:1,sourceStart:i*100,sourceEnd:i*100+30,frameTimes:[i*100],endBoundaryFrame:i*100+30,sourceFirstFrame:i*1000,sourceEndFrameExclusive:i*1000+1}}));
  const poolRef=await put('pool.json',{pool});
  const preparation=await put('preparation.json',{policy:scoringPolicy});
  const parent=join(dir,'parent');await mkdir(parent);
  const parentRow=await put('parent/reservation-1.json',{schemaVersion:1,manifestSha256:'a'.repeat(64),requestSha256:'b'.repeat(64),
    responsePath:'original',ordinal:1,reservedNanodollars:44707840});
  const budget=await put('budget-scope.json',{parentFolder:parent,parentManifestSha256:'a'.repeat(64),parentReservations:[parentRow],
    maxCombinedCalls:32,combinedCeilingNanodollars:1500000000,perAttemptNanodollars:44707840});
  const context={beforeSeconds:0,afterSeconds:20};const batches=[];
  for(const [i,subset] of [pool.slice(0,8),pool.slice(8)].entries()){
    const body=scoringRequestBody(scoringMessages(f.transcript,f.analysis,subset,context));
    batches.push(await put(`batch-${i+1}.json`,{candidateIds:subset.map(c=>c.id),inputTokens:100,body,bodySha256:sha(body)}));
  }
  const manifestValue={schemaVersion:1,stage:'bounded_scoring_execution_scope',provider:'groq',model:'openai/gpt-oss-120b',
    inputId:'TEST',preparation,pool:poolRef,transcript,analysis,budget,batches,rankingContext:context,
    implementations:await scoringExecutionImplementations(),evidence:[preparation],maxAdditionalAttempts:2,
    freeTierOnly:true,paidUsageAuthorized:false,automaticRetries:0};
  const manifest=await put('manifest.json',manifestValue);
  const approve=async(manifestSha256=manifest.sha256)=>put('approval.json',{schemaVersion:1,stage:'bounded_scoring_execution_approval',
    approved:true,approvedBy:'owner',approvedAt:'2026-12-04T12:00:00Z',manifestSha256,provider:'groq',
    maxAdditionalAttempts:2,freeTierOnly:true,paidUsageAuthorized:false});
  vi.stubEnv('GROQ_API_KEY','synthetic-test-credential');
  const counter=async(bodies:unknown[])=>bodies.map(()=>100);
  const rate=async()=>({ready:true,retryAt:0});
  let calls=0;
  const transport=async(body:unknown)=>{
    calls++;const b=body as {messages:{content:string}[]};
    const data=JSON.parse(b.messages[1]!.content) as {candidates:{candidateId:string}[]};
    return {status:200,text:JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify({scores:data.candidates.map(c=>
      ({candidateId:c.candidateId,completeness:4,value:4,hook:4,clarity:4,honesty:4,reason:'Complete test point.'}))})}}],usage:{total_tokens:200}})};
  };
  return {dir,put,manifest,manifestValue,approve,counter,rate,transport,calls:()=>calls};
}

it('makes no submissions at construction and rejects missing or stale exact authority',async()=>{
  const f=await fixture();const executor=await createScoringExecutor(f.manifest,{counter:f.counter,rate:f.rate,transport:f.transport});
  expect(f.calls()).toBe(0);await expect(executor.execute(1)).rejects.toThrow('owner approval');
  const approval=await f.approve('f'.repeat(64));
  const stale=await createScoringExecutor(f.manifest,{approval,counter:f.counter,rate:f.rate,transport:f.transport});
  await expect(stale.execute(1)).rejects.toThrow();expect(f.calls()).toBe(0);
});
it('reuses verified responses without credentials or another reservation',async()=>{
  const f=await fixture(),approval=await f.approve();
  const executor=await createScoringExecutor(f.manifest,{approval,counter:f.counter,rate:f.rate,transport:f.transport});
  const first=await executor.execute(1);expect(first.status).toBe('complete');
  vi.stubEnv('GROQ_API_KEY','');expect(await executor.execute(1)).toEqual(first);expect(f.calls()).toBe(1);
  const budget=JSON.parse(await readFile(join(executor.folder,'budget/reservation-1.json'),'utf8'));
  expect(budget.ordinal).toBe(1);expect(budget.reservedNanodollars).toBe(44707840);
});
it('holds an uncertain submission and never automatically resends it',async()=>{
  const f=await fixture(),approval=await f.approve();let calls=0;
  const executor=await createScoringExecutor(f.manifest,{approval,counter:f.counter,rate:f.rate,
    transport:async()=>{calls++;throw Error('synthetic connection interruption');}});
  await expect(executor.execute(1)).rejects.toThrow('interruption');
  await expect(executor.execute(1)).rejects.toThrow('uncertain');expect(calls).toBe(1);
});
it('preserves HTTP failures and invalid score responses without retrying',async()=>{
  for(const status of [429,200]){
    const f=await fixture(),approval=await f.approve();let calls=0;
    const executor=await createScoringExecutor(f.manifest,{approval,counter:f.counter,rate:f.rate,transport:async()=>{
      calls++;return {status,text:JSON.stringify({choices:[{finish_reason:'stop',message:{content:'{"scores":[]}'}}]})};}});
    await expect(executor.execute(1)).rejects.toThrow();await expect(executor.execute(1)).rejects.toThrow();expect(calls).toBe(1);
    expect(await readFile(join(executor.folder,'batch-1.response.json'),'utf8')).toContain(`"status": ${status}`);
  }
});
it('defers locally before claiming an attempt or reserving the monetary allowance',async()=>{
  const f=await fixture(),approval=await f.approve();
  const executor=await createScoringExecutor(f.manifest,{approval,counter:f.counter,transport:f.transport,
    rate:async()=>({ready:false,retryAt:12345})});
  expect(await executor.execute(1)).toEqual({status:'deferred',retryAt:12345});expect(f.calls()).toBe(0);
  await expect(readFile(join(executor.folder,'batch-1.intent.json'))).rejects.toThrow();
  await expect(readFile(join(executor.folder,'budget/reservation-1.json'))).rejects.toThrow();
});
it('rejects changed response bytes and changed prepared input evidence',async()=>{
  const f=await fixture(),approval=await f.approve();
  const executor=await createScoringExecutor(f.manifest,{approval,counter:f.counter,transport:f.transport,rate:f.rate});
  await executor.execute(1);const path=join(executor.folder,'batch-1.response.json');
  const receipt=JSON.parse(await readFile(path,'utf8'));receipt.text+=' ';await writeFile(path,JSON.stringify(receipt));
  await expect(executor.execute(1)).rejects.toThrow('checksum');expect(f.calls()).toBe(1);
  await writeFile(f.manifestValue.pool.path,'{}');await expect(executor.execute(2)).rejects.toThrow('evidence changed');expect(f.calls()).toBe(1);
});
it('allows only one concurrent submission for the same batch',async()=>{
  const f=await fixture(),approval=await f.approve();
  const executor=await createScoringExecutor(f.manifest,{approval,counter:f.counter,transport:f.transport,rate:f.rate});
  const result=await Promise.allSettled([executor.execute(1),executor.execute(1)]);
  expect(result.filter(r=>r.status==='fulfilled').length).toBeGreaterThanOrEqual(1);expect(f.calls()).toBe(1);
});
