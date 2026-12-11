import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {afterEach,expect,it} from 'vitest';
import {prepareHeldoutTranscription,runHeldoutTranscription} from './heldout-transcription.ts';

const folders:string[]=[];
afterEach(async()=>{for(const f of folders.splice(0))await rm(f,{recursive:true,force:true});});
const sha=(bytes:string|Buffer)=>createHash('sha256').update(bytes).digest('hex');
async function fixture(){
  const folder=await mkdtemp(join(tmpdir(),'clipverti-heldout-authority-'));folders.push(folder);
  const save=async(name:string,value:unknown)=>{const path=join(folder,name),bytes=JSON.stringify(value);await writeFile(path,bytes);return {path,sha256:sha(bytes)};};
  const video=join(folder,'source.fixture'),audio=join(folder,'audio.fixture');
  await writeFile(video,'synthetic source');await writeFile(audio,'synthetic compressed audio');
  const sourceSha256=sha(await readFile(video)),audioSha256=sha(await readFile(audio));
  const source=await save('source.json',{inputId:'TEST',sourcePath:video,sourceSha256,sizeBytes:16,durationSeconds:1800});
  const request=await save('request.json',{inputId:'TEST',sourceSha256,audioSha256,sourceDurationSeconds:1800,
    sourceOffsetSeconds:0,audioDurationSeconds:1800,options:{model:'nova-3',language:'en',diarize_model:'latest',punctuate:true,utterances:true}});
  const preparation=await save('preparation.json',{identity:{source,sourceSha256},compressed:{path:audio,sha256:audioSha256},
    importRequest:request,pcmSamples16k:28_800_000,compressedDecodedSamples16k:28_800_000,compressedBytes:(await readFile(audio)).length,
    providerRequests:0,externalUploadApproved:false,spendApproved:false});
  const tariff=await save('tariff.json',{inputId:'TEST',baseReferenceUSDPerMinute:'0.0048',diarizationReferenceUSDPerMinute:'0.0020',
    proposedCeilingUSD:'0.50',proposedMaxAttempts:1,uploadAuthorization:false,spendAuthorization:false});
  const prepared=await prepareHeldoutTranscription(source,preparation,tariff,join(folder,'scope'));
  const scope={path:prepared.path,sha256:prepared.sha256};
  const approve=(scopeSha256=scope.sha256)=>save('approval.json',{schemaVersion:1,stage:'heldout_transcription_execution_approval',approved:true,
    approvedBy:'owner',approvedAt:'2026-12-03T00:00:00Z',scopeSha256,provider:'deepgram',uploadCompressedAudio:true,maxAttempts:1,ceilingNanodollars:500_000_000});
  const blind=await save('blind.json',{schemaVersion:1,inputId:'TEST',sourceSha256,sourceDuration:1800,reviewer:'Synthetic fixture editor',
    sawAppPicksBeforeSubmission:false,submittedAt:'2026-12-03T00:00:00Z',picks:Array.from({length:5},(_,i)=>({rank:i+1,start:i*60,end:i*60+30,reason:'Fixture pick'}))});
  return {folder,audio,source,scope,prepared,approve,blind,save};
}
it('prepares an exact scope without execution authority and refuses a wrong approval hash',async()=>{
  const f=await fixture();expect(f.prepared.executionAuthorized).toBe(false);expect(f.prepared.referenceUSD).toBe(.204);
  let calls=0;const submit=async()=>{calls++;throw Error('Must not submit');};
  await expect(runHeldoutTranscription(f.scope,await f.approve('a'.repeat(64)),f.blind,{submit})).rejects.toThrow('scopeSha256');expect(calls).toBe(0);
});
it('requires five frozen unexposed picks and their exact source identity',async()=>{
  const f=await fixture(),approval=await f.approve();let calls=0;
  const submit=async()=>{calls++;throw Error('Must not submit');};
  const blind=JSON.parse(await readFile(f.blind.path,'utf8'));blind.sawAppPicksBeforeSubmission=true;
  await expect(runHeldoutTranscription(f.scope,approval,await f.save('exposed.json',blind),{submit})).rejects.toThrow();
  blind.sawAppPicksBeforeSubmission=false;blind.inputId='OTHER';
  await expect(runHeldoutTranscription(f.scope,approval,await f.save('other.json',blind),{submit})).rejects.toThrow('another source');expect(calls).toBe(0);
});
it('preserves the single reservation after uncertainty and prevents a second submit call',async()=>{
  const f=await fixture(),approval=await f.approve();let calls=0;
  const submit=async()=>{calls++;throw Error('simulated uncertain outcome');};
  await expect(runHeldoutTranscription(f.scope,approval,f.blind,{submit})).rejects.toThrow('simulated uncertain');
  await expect(runHeldoutTranscription(f.scope,approval,f.blind,{submit})).rejects.toThrow('already reserved');expect(calls).toBe(1);
});
it('rejects changed audio and refuses an understated tariff reservation even with a new fixture approval',async()=>{
  const f=await fixture(),approval=await f.approve();let calls=0;const submit=async()=>{calls++;throw Error('Must not submit');};
  await writeFile(f.audio,'changed audio');await expect(runHeldoutTranscription(f.scope,approval,f.blind,{submit})).rejects.toThrow('evidence changed');
  const g=await fixture(),scope=JSON.parse(await readFile(g.scope.path,'utf8'));scope.referenceNanodollars=0;
  const altered=await g.save('altered-scope.json',scope);
  await expect(runHeldoutTranscription(altered,await g.approve(altered.sha256),g.blind,{submit})).rejects.toThrow('tariff reference');expect(calls).toBe(0);
});

it('binds curl routing to a distinct exact scope and rejects the earlier native approval',async()=>{
  const f=await fixture(),previousApproval=await f.approve();
  const previous=JSON.parse(await readFile(f.scope.path,'utf8'));
  const prepared=await prepareHeldoutTranscription(f.source,previous.audioPreparation,previous.tariff,
    join(f.folder,'curl-scope'),{transport:'curl'});
  const scope={path:prepared.path,sha256:prepared.sha256};expect(scope.sha256).not.toBe(f.scope.sha256);
  const saved=JSON.parse(await readFile(scope.path,'utf8'));expect(saved.transport).toBe('curl');
  expect(saved.implementations.some((r:{path:string})=>r.path.endsWith('/stages/deepgram-curl.ts'))).toBe(true);
  let calls=0,received:string|undefined;
  const submit=async(_request:unknown,_audio:string,_prefix:string,options?:{transport?:'node'|'curl';curlExecutable?:string})=>{
    calls++;received=options?.transport;throw Error('simulated curl outcome');
  };
  await expect(runHeldoutTranscription(scope,previousApproval,f.blind,{submit})).rejects.toThrow('scopeSha256');
  expect(calls).toBe(0);
  const approval=await f.approve(scope.sha256);
  await expect(runHeldoutTranscription(scope,approval,f.blind,{submit})).rejects.toThrow('simulated curl outcome');
  expect(received).toBe('curl');expect(calls).toBe(1);
  await expect(runHeldoutTranscription(scope,approval,f.blind,{submit})).rejects.toThrow('already reserved');
  expect(calls).toBe(1);
});
