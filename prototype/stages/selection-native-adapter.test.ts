import {mkdtemp,writeFile,readFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {afterEach,expect,it} from 'vitest';
import {pipelineFixture} from './selection-sentence-pipeline.fixture.ts';
import {snapCuts,defaultSnapConfig} from './snap-cuts.ts';
import {createVerifiedNativeAdapter} from './selection-native-adapter.ts';
import type {SentencePipelineCut} from './selection-sentence-pipeline.ts';

const dirs:string[]=[];
afterEach(async()=>{for(const dir of dirs.splice(0))await rm(dir,{recursive:true,force:true});});
const sha=(bytes:string|Buffer)=>createHash('sha256').update(bytes).digest('hex');
async function fixture(frameRoomCase=false){
  const folder=await mkdtemp(join(tmpdir(),'clipverti-native-adapter-'));dirs.push(folder);
  const f=pipelineFixture(frameRoomCase?
    [{text:'Team.',start:138.185,end:138.485},{text:'On',start:138.565,end:138.685},
      {text:'table.',start:139,end:139.365},{text:"I'll",start:139.365,end:139.605},
      {text:'remember.',start:148.4,end:148.6399},{text:'The',start:178,end:178.2},
      {text:'innocent.',start:183,end:183.25},{text:'Players.',start:183.89,end:184.13}]:
    Array.from({length:360},(_,i)=>({text:`Point${i}.`,start:i*5,end:i*5+1})));
  if(frameRoomCase){
    const speakers=['SPEAKER_00','SPEAKER_02','SPEAKER_02','SPEAKER_17','SPEAKER_17','SPEAKER_17','SPEAKER_17','SPEAKER_20'];
    f.transcript.segments[0]!.words.forEach((w,i)=>{w.speaker=speakers[i]!;});
    f.transcript.speakerTurns=f.transcript.segments.flatMap(s=>s.words).map(w=>({start:w.start!,end:w.end!,speaker:w.speaker!}));
  }
  const media=join(folder,'recovered.bin');await writeFile(media,'fixture media bytes');
  const save=async(name:string,value:unknown)=>{const path=join(folder,name),bytes=JSON.stringify(value);await writeFile(path,bytes);return {path,sha256:sha(bytes)};};
  const transcript=await save('transcript.json',f.transcript);
  f.analysis.transcriptSha256=transcript.sha256;
  const analysis=await save('analysis.json',f.analysis);
  const permission=join(folder,'corpus.md');await writeFile(permission,'TEST: owner-approved synthetic test fixture.');
  const permissionEvidence={path:permission,sha256:sha(await readFile(permission))};
  const manifest=await save('manifest.json',{permission_record:'corpus.md#test',files:[{id:'TEST',path:join(folder,'original.bin'),
    sha256:f.transcript.sourceSha256,duration_eligible:true,working_copy:{path:media,sha256:sha(await readFile(media))}}]});
  const result=snapCuts({inputId:'TEST',durationSeconds:1800,words:f.transcript.segments.flatMap(s=>s.words),cutTimes:[],
    clips:[{start:frameRoomCase?140:5,end:frameRoomCase?183.25:30,rank:1,hookLine:'Fixture point'}],config:defaultSnapConfig,contextPolicy:'preserve_requested_interval'});
  const cuts=result.decisions as SentencePipelineCut[];
  expect(cuts[0]!.status).toBe('snapped');
  return {...f,folder,media,cuts,config:{manifest,transcript,analysis,permissionEvidence,outputDir:join(folder,'cache')}};
}
const runtime={python:'test-python',ffprobe:'test-ffprobe'};
function frames(cuts:SentencePipelineCut[]){return {width:640,height:360,sourceFrameCount:1801,sourceOriginSeconds:0,
  clips:cuts.map(c=>({rank:c.proposal.rank,sourceStart:c.start,sourceEnd:c.end,
    frameTimes:Array.from({length:c.end-c.start},(_,i)=>c.start+i),endBoundaryFrame:c.end,
    sourceFirstFrame:c.start,sourceEndFrameExclusive:c.end})),reviews:[]};}
it('uses the manifest-mapped recovered bytes, rechecks protections and safely reuses a persisted native plan',async()=>{
  const f=await fixture();let calls=0;
  const adapter=await createVerifiedNativeAdapter(f.config,{runtime,probe:async()=>{calls++;return frames(f.cuts);}});
  expect(adapter.physicalSource.path).toBe(f.media);
  const first=await adapter.nativeFrames(f.cuts),second=await adapter.nativeFrames(f.cuts);
  expect(first).toEqual(second);expect(calls).toBe(1);expect(adapter.evidence().map(v=>v.reused)).toEqual([false,true]);
  const other=await createVerifiedNativeAdapter(f.config,{runtime,probe:async()=>{throw Error('Cache must be used');}});
  expect(await other.nativeFrames(f.cuts)).toEqual(first);expect(other.evidence()[0]!.reused).toBe(true);
});
it('rejects changed source bytes, changed input artifacts and a mismatched permission reference',async()=>{
  const f=await fixture(),adapter=await createVerifiedNativeAdapter(f.config,{runtime,probe:async()=>frames(f.cuts)});
  await writeFile(f.media,'changed source');await expect(adapter.nativeFrames(f.cuts)).rejects.toThrow('input changed');
  const g=await fixture();await writeFile(g.config.analysis.path,'changed analysis');
  await expect(createVerifiedNativeAdapter(g.config,{runtime})).rejects.toThrow('input changed');
  const h=await fixture();await expect(createVerifiedNativeAdapter({...h.config,permissionEvidence:h.config.transcript},{runtime})).rejects.toThrow('permission record');
});
it('rejects forged safe intervals before probing and never caches incorrect source geometry',async()=>{
  const f=await fixture();let calls=0;
  const adapter=await createVerifiedNativeAdapter(f.config,{runtime,probe:async()=>{calls++;return {...frames(f.cuts),width:999};}});
  const forged=structuredClone(f.cuts);forged[0]!.startBoundary.allowedInterval.max+=1;
  await expect(adapter.nativeFrames(forged)).rejects.toThrow('reconstructed');expect(calls).toBe(0);
  await expect(adapter.nativeFrames(f.cuts)).rejects.toThrow('geometry');
  expect((await readdir(f.config.outputDir)).some(n=>n.startsWith('frames-'))).toBe(false);
});
it('binds frame-room reconstruction to scoped policy and retains native exclusions',async()=>{
  const f=await fixture(true),policy={boundaryPreference:'measured_frame_room' as const,preferredFrameGapSeconds:.04};let calls=0;
  const changed=snapCuts({inputId:'TEST',durationSeconds:1800,words:f.transcript.segments.flatMap(s=>s.words),
    cutTimes:[],clips:f.cuts.map(c=>c.proposal),config:defaultSnapConfig,contextPolicy:'preserve_requested_interval',...policy}).decisions as SentencePipelineCut[];
  expect(changed[0]!.start).not.toBe(f.cuts[0]!.start);
  const probe=async()=>{calls++;return {width:640,height:360,sourceFrameCount:1801,sourceOriginSeconds:0,
    clips:[],reviews:[{rank:1,reason:'no_source_frame_in_safe_interval'}]};};
  const ordinary=await createVerifiedNativeAdapter(f.config,{runtime,probe});
  await expect(ordinary.nativeFrames(changed)).rejects.toThrow('reconstructed');expect(calls).toBe(0);
  const scoped=await createVerifiedNativeAdapter({...f.config,boundaryPlanning:policy},{runtime,probe});
  const value=await scoped.nativeFrames(changed);expect(calls).toBe(1);
  expect(value).toMatchObject({clips:[],reviews:[{rank:1,reason:'no_source_frame_in_safe_interval'}]});
  expect(JSON.parse(await readFile(scoped.adapter.path,'utf8')).inputs.boundaryPlanning).toEqual(policy);
  await expect(createVerifiedNativeAdapter({...f.config,boundaryPlanning:{boundaryPreference:'measured_frame_room'}},{runtime,probe})).rejects.toThrow();
});
it('does not persist a probe if the source changes while it is running',async()=>{
  const f=await fixture();const adapter=await createVerifiedNativeAdapter(f.config,{runtime,probe:async()=>{
    await writeFile(f.media,'changed during probe');return frames(f.cuts);
  }});
  await expect(adapter.nativeFrames(f.cuts)).rejects.toThrow('Source changed');
  expect((await readdir(f.config.outputDir)).some(n=>n.startsWith('frames-'))).toBe(false);
});
it('refuses a corrupted cache and concurrent identical probes without silently repeating work',async()=>{
  const f=await fixture();let release!:()=>void,started!:()=>void;
  const gate=new Promise<void>(r=>{release=r;}),ready=new Promise<void>(r=>{started=r;});
  const adapter=await createVerifiedNativeAdapter(f.config,{runtime,probe:async()=>{started();await gate;return frames(f.cuts);}});
  const first=adapter.nativeFrames(f.cuts);await ready;
  await expect(adapter.nativeFrames(f.cuts)).rejects.toThrow('locked');release();await first;
  const cached=adapter.evidence()[0]!.frames.path;await writeFile(cached,'changed cache');
  await expect(adapter.nativeFrames(f.cuts)).rejects.toThrow('checksum differs');
});
