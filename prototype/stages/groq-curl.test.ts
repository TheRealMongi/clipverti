import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterEach,it,expect} from 'vitest';
import {curlGroqRequest} from './groq-curl.ts';
const folders:string[]=[];
afterEach(async()=>{for(const folder of folders.splice(0))await rm(folder,{recursive:true,force:true});});
async function executable(source:string){const folder=await mkdtemp(join(tmpdir(),'clipverti-curl-'));folders.push(folder);
  const path=join(folder,'fake-curl');await writeFile(path,'#!/usr/bin/python3\n'+source,{mode:0o700});return path;}
it('sends JSON and secret on separate pipes with retries and redirects disabled',async()=>{
  const command=await executable(`import sys,json,pathlib
h=sys.stdin.read();args=sys.argv[1:]
body=json.loads(pathlib.Path(args[args.index('--data-binary')+1][1:]).read_text())
print(json.dumps({'body':body,'auth':h.strip()=='Authorization: Bearer test-only-secret','secretInArgs':any('test-only-secret' in x for x in args),'args':args}))
sys.stdout.write('200')`);
  const response=await curlGroqRequest({messages:['example']},'test-only-secret',command),saved=JSON.parse(response.text);
  expect(response.status).toBe(200);expect(saved.auth).toBe(true);expect(saved.secretInArgs).toBe(false);
  expect(saved.body).toEqual({messages:['example']});
  for(const pair of [['--retry','0'],['--max-redirs','0'],['--connect-timeout','15'],['--max-time','90']])
    expect(saved.args[saved.args.indexOf(pair[0])+1]).toBe(pair[1]);
});
it('retains HTTP errors as responses rather than silently retrying them',async()=>{
  const command=await executable(`import sys,json
sys.stdin.read();print(json.dumps({'error':'quota'},separators=(',',':')));sys.stdout.write('429')`);
  expect(await curlGroqRequest({},'test-key',command)).toEqual({status:429,text:'{"error":"quota"}'});
});
it('reports safe transport codes without publishing diagnostics or credentials',async()=>{
  const command=await executable(`import sys
sys.stdin.read();sys.stderr.write('test-only-secret');sys.exit(7)`);
  try{await curlGroqRequest({},'test-only-secret',command);throw Error('Expected failure');}
  catch(error){expect(String(error)).not.toContain('test-only-secret');expect((error as Error).cause).toEqual({code:'CURL_EXIT_7'});}
  await expect(curlGroqRequest({},'bad\nheader',command)).rejects.toThrow('valid GROQ_API_KEY');
});
