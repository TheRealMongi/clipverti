import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {afterEach,expect,it} from 'vitest';
import {cachedFramePlan} from './frame-plan-cache.ts';
const dirs:string[]=[];afterEach(async()=>{for(const d of dirs.splice(0))await rm(d,{recursive:true,force:true});});
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
async function fixture(){const dir=await mkdtemp(join(tmpdir(),'frame-cache-'));dirs.push(dir);const sourcePath=join(dir,'source');await writeFile(sourcePath,'source');return {dir,folder:join(dir,'plans'),identity:{sourcePath,sourceSha256:sha('source'),planSha256:'a'.repeat(64),snappingSha256:'b'.repeat(64),plannerSha256:'c'.repeat(64),workerSha256:'d'.repeat(64),runtimeSha256:'e'.repeat(64)}};}
it('reuses exact source/input/code/runtime evidence without another probe',async()=>{
 const f=await fixture();let calls=0;const probe=async()=>{calls++;return {clips:[],reviews:[]};};
 const first=await cachedFramePlan(f.identity,{cut:1},probe,f.folder);const second=await cachedFramePlan(f.identity,{cut:1},probe,f.folder);
 expect(calls).toBe(1);expect(second).toEqual({...first,reused:true});
 await cachedFramePlan({...f.identity,workerSha256:'f'.repeat(64)},{cut:1},probe,f.folder);
 await cachedFramePlan({...f.identity,runtimeSha256:'f'.repeat(64)},{cut:1},probe,f.folder);
 await cachedFramePlan(f.identity,{cut:2},probe,f.folder);expect(calls).toBe(4);
});
it('refuses corrupted cache evidence instead of probing again',async()=>{
 const f=await fixture();const first=await cachedFramePlan(f.identity,{},async()=>({clips:[]}),f.folder);
 await writeFile(first.path,(await readFile(first.path,'utf8'))+' ');
 await expect(cachedFramePlan(f.identity,{},async()=>{throw Error('Must not probe');},f.folder)).rejects.toThrow('checksum');
});
it('does not cache an interrupted probe or a source changed during probing',async()=>{
 const f=await fixture();await expect(cachedFramePlan(f.identity,{},async()=>{throw Error('Interrupted');},f.folder)).rejects.toThrow('Interrupted');
 await expect(cachedFramePlan(f.identity,{},async()=>{await writeFile(f.identity.sourcePath,'changed');return {};},f.folder)).rejects.toThrow('Source changed');
});
