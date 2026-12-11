import { execFile } from 'node:child_process';
import {createHash} from 'node:crypto';
import { mkdtemp, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, expect, it } from 'vitest';
import { defaultReframeConfig, invokeReframe } from './reframe.ts';
import { reframeRequestSchema, validateReframe } from './reframe-schema.ts';
import { defaultRenderConfig, frameSpecSchema, invokeRender, renderClip, renderConfigSchema, validateFrames, renderingReframeRequest, validateFrameOutcomes, invokeFramePlanner } from './render.ts';
import { checksum } from './transcription-input.ts';
const folders: string[] = [];
afterEach(async () => {for (const dir of folders.splice(0)) await rm(dir, {recursive: true, force: true});});
const spec = frameSpecSchema.parse({rank: 1, sourceStart: .1, sourceEnd: 20.1,
  frameTimes: Array.from({length: 200}, (_, i) => (i + 1) / 10), endBoundaryFrame: 20.1,
  sourceFirstFrame: 1, sourceEndFrameExclusive: 201});
const cuts = [{status: 'snapped' as const, start: .1, end: 20.1, proposal: {rank: 1},
  startBoundary: {allowedInterval: {min: .1, max: .1}}, endBoundary: {allowedInterval: {min: 20.1, max: 20.1}}}];
it('accepts only ordered, complete source frame timelines inside the approved boundary gaps', () => {
  expect(validateFrames([spec], cuts)).toEqual([spec]);
  for (const mutation of [
    {sourceStart: 0}, {sourceEnd: 20.2}, {frameTimes: [0, .2]}, {frameTimes: [.1, .1]},
    {sourceEndFrameExclusive: 200}, {rank: 2}, {endBoundaryFrame: 21},
  ]) expect(() => validateFrames([{...spec, ...mutation}], cuts)).toThrow();
  expect(() => validateFrames([], cuts)).toThrow();
  expect(renderConfigSchema.parse(defaultRenderConfig)).toEqual(defaultRenderConfig);
  expect(() => renderConfigSchema.parse({...defaultRenderConfig, width: 721})).toThrow();
});
async function nativeFixture() {
  const dir = await mkdtemp(join(tmpdir(), 'clipverti-render-ts-')); folders.push(dir);
  const source = join(dir, 'source.mp4');
  await promisify(execFile)('ffmpeg', ['-v', 'error', '-nostdin', '-n', '-f', 'lavfi', '-i',
    'testsrc2=size=320x180:rate=10:duration=22', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=22',
    '-c:v', 'libx264', '-threads', '2', '-c:a', 'aac', source]);
  const config = await defaultReframeConfig();
  const sourceSha256 = await checksum(source);
  const request = reframeRequestSchema.parse({schemaVersion: 1, stage: 'reframing', inputId: 'TEST', sourceSha256,
    analysisSha256: 'a'.repeat(64), snappingSha256: 'b'.repeat(64), transcriptSha256: 'c'.repeat(64),
    durationSeconds: 22, config, media: {width: 320, height: 180, sampleWidth: 320, sampleHeight: 180,
      audioPresent: true, sourceOriginSeconds: 0}, shots: [{start: 0, end: 22, cutScore: null}],
    faceSamples: Array.from({length: 44}, (_, i) => ({time: i / 2, truncated: false, faces: []})), clips: [{rank: 1, start: .1, end: 20.1}]});
  const plan = validateReframe(await invokeReframe(request, process.env.PYTHON_BIN ?? new URL('../.venv/bin/python', import.meta.url).pathname), request);
  const prepared = await invokeRender({action: 'prepare', sourcePath: source, plan, cuts}) as {clips: unknown};
  const frames = validateFrames(prepared.clips, cuts);
  const options = {sourcePath: source, sourceSha256, planSha256: 'd'.repeat(64), snappingSha256: 'b'.repeat(64),
    inputId: 'TEST', clip: plan.clips[0]!, spec: frames[0]!, media: plan.media, outputDir: dir,
    config: renderConfigSchema.parse({width: 180, height: 320, crf: 20, preset: 'fast'})};
  return {dir, source, options, request, plan};
}
it('natively encodes a complete vertical clip with original audio, verifies cache and refuses corruption', async () => {
  const {dir, source, options} = await nativeFixture();
  const first = await renderClip(options);
  expect(first.reused).toBe(false); expect(first.metadata.frameCount).toBe(200); expect(first.metadata.audioCodec).toBe('aac');
  expect(first.layoutFrames).toEqual({crop: 0, blurred_background: 200});
  const second = await renderClip(options);
  expect(second.reused).toBe(true); expect(second.sha256).toBe(first.sha256);
  await writeFile(first.path, 'corrupt');
  await expect(renderClip(options)).rejects.toThrow('will not be overwritten');
  expect(await readFile(first.path, 'utf8')).toBe('corrupt');
  await writeFile(source, 'changed');
  await expect(renderClip(options)).rejects.toThrow('Source video checksum changed');
}, 60_000);

it('keeps original source identity separate from recovered media bytes during reframing validation',async()=>{
  const f=await nativeFixture(),original='e'.repeat(64);
  const plan={...f.plan,sourceSha256:original};
  const analysis={...f.request,sourceSha256:original};
  const request=renderingReframeRequest(plan.config,analysis,f.request,f.request.clips);
  expect(request.sourceSha256).toBe(original);expect(request.sourceSha256).not.toBe(f.options.sourceSha256);
  expect(()=>validateReframe(plan,request)).not.toThrow();
  expect(()=>validateReframe(plan,{...request,sourceSha256:f.options.sourceSha256})).toThrow('identity');
});
async function legacyFixture(workerChanged=false) {
  const f=await nativeFixture(),first=await renderClip(f.options);
  const receipt=JSON.parse(await readFile(first.receiptPath,'utf8'));
  receipt.identity.adapterSha256='f'.repeat(64);
  if(workerChanged)receipt.identity.workerSha256='e'.repeat(64);
  const key=createHash('sha256').update(JSON.stringify(receipt.identity)).digest('hex');
  const oldPath=join(f.dir,`TEST-rank-1-${key}.mp4`),oldReceipt=oldPath.replace(/\.mp4$/,'.json');
  await rename(first.path,oldPath);await rm(first.receiptPath);
  await writeFile(oldReceipt,JSON.stringify(receipt,null,2)+'\n');
  return {...f,first,oldPath,oldReceipt};
}
it('reuses verified encoded bytes across adapter-only changes with immutable original provenance',async()=>{
  const f=await legacyFixture();const oldBytes=await readFile(f.oldReceipt),oldHash=await checksum(f.oldReceipt);
  const result=await renderClip(f.options);
  expect(result.reused).toBe(true);expect(result.path).toBe(f.first.path);expect(result.sha256).toBe(f.first.sha256);
  expect(await readFile(f.oldReceipt)).toEqual(oldBytes);
  expect((await stat(result.path)).ino).not.toBe((await stat(f.oldPath)).ino);
  const current=JSON.parse(await readFile(result.receiptPath,'utf8'));
  expect(current.reuseSource.receiptSha256).toBe(oldHash);expect(current.reuseSource.adapterSha256).toBe('f'.repeat(64));
  expect((await renderClip(f.options)).reused).toBe(true);
  await writeFile(f.oldReceipt,Buffer.concat([oldBytes,Buffer.from(' ')]));
  await expect(renderClip(f.options)).rejects.toThrow('provenance');
  await writeFile(f.oldReceipt,oldBytes);await writeFile(result.path,'corrupt copy');
  await expect(renderClip(f.options)).rejects.toThrow('will not be overwritten');
  expect(await checksum(f.oldPath)).toBe(f.first.sha256);
},60_000);
it('encodes afresh when the worker differs instead of adopting incompatible legacy media',async()=>{
 const f=await legacyFixture(true),result=await renderClip(f.options);
 expect(result.reused).toBe(false);expect((await readdir(f.dir)).filter(p=>p.startsWith('TEST-rank-1-')&&p.endsWith('.mp4'))).toHaveLength(2);
},60_000);

it('accounts for every frame-plan candidate and excludes blocked ranks without renumbering',()=>{
 const cuts2=[{...cuts[0]!,proposal:{rank:2}},{...cuts[0]!,proposal:{rank:3}}];
 const outcome={width:320,height:180,sourceFrameCount:220,sourceOriginSeconds:0,clips:[{...spec,rank:3}],
   reviews:[{rank:2,reason:'no_source_frame_in_safe_interval'}]};
 expect(validateFrameOutcomes(outcome,cuts2).clips[0]!.rank).toBe(3);
 expect(validateFrameOutcomes({...outcome,sourceFrameCount:221,timestampedSourceFrameCount:220,excludedUntimedTailFrames:1},cuts2).excludedUntimedTailFrames).toBe(1);
 expect(()=>validateFrameOutcomes({...outcome,timestampedSourceFrameCount:219,excludedUntimedTailFrames:0},cuts2)).toThrow('tail counts');
 expect(()=>validateFrameOutcomes({...outcome,sourceFrameCount:1000,timestampedSourceFrameCount:200,excludedUntimedTailFrames:800},cuts2)).toThrow('unavailable source frames');
 expect(()=>validateFrameOutcomes({...outcome,reviews:[]},cuts2)).toThrow('omitted');
 expect(()=>validateFrameOutcomes({...outcome,reviews:[...outcome.reviews,...outcome.reviews]},cuts2)).toThrow();
 expect(()=>validateFrameOutcomes({...outcome,clips:[spec]},cuts2)).toThrow();
});
it('uses the native planner to retain blocked-frame outcomes while rendering the other candidate',async()=>{
 const f=await nativeFixture();
 const blocked={...cuts[0]!,proposal:{rank:2},start:.125,end:20.125,
   startBoundary:{allowedInterval:{min:.125,max:.125}},endBoundary:{allowedInterval:{min:20.125,max:20.125}}};
 const blockedClip={...f.plan.clips[0]!,rank:2,sourceStart:.125,sourceEnd:20.125};
 const plan={...f.plan,clips:[blockedClip,f.plan.clips[0]!]};
 const result=validateFrameOutcomes(await invokeFramePlanner({sourcePath:f.source,plan,cuts:[blocked,cuts[0]!]}),[blocked,cuts[0]!]);
 expect(result.clips.map(c=>c.rank)).toEqual([1]);expect(result.reviews).toEqual([{rank:2,reason:'no_source_frame_in_safe_interval'}]);
});
