import {spawn} from 'node:child_process';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

/** Fixed endpoint, no retries/redirects. Secret travels through stdin, never command arguments or logs. */
export async function curlGroqRequest(body:unknown,key:string,executable='curl'):Promise<{status:number;text:string}>{
  if(!key.trim()||/[\r\n\0]/.test(key))throw Error('Configure a valid GROQ_API_KEY in .env.prototype.');
  const folder=await mkdtemp(join(tmpdir(),'clipverti-groq-upload-')),bodyPath=join(folder,'body.json');
  try{
  await writeFile(bodyPath,JSON.stringify(body),{mode:0o600});
  const args=['--ipv4','--silent','--show-error','--request','POST','--url','https://api.groq.com/openai/v1/chat/completions',
    '--proto','=https','--connect-timeout','15','--max-time','90','--retry','0','--max-redirs','0',
    '--header','@-','--header','Content-Type: application/json','--data-binary',`@${bodyPath}`,'--write-out','\n%{http_code}'];
  return await new Promise<{status:number;text:string}>((accept,reject)=>{
    const child=spawn(executable,args,{stdio:['pipe','pipe','pipe'],shell:false});
    const chunks:Buffer[]=[];let size=0,tooLarge=false;
    const timer=setTimeout(()=>child.kill('SIGKILL'),95_000);
    const fail=(code:string)=>reject(new Error('Groq curl transport did not yield a complete response.',{cause:{code}}));
    child.stdout.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>1_048_592){tooLarge=true;child.kill('SIGKILL');}else chunks.push(chunk);});
    // Drain diagnostics without publishing server/client text that might contain private data.
    child.stderr.on('data',()=>{});
    child.on('error',()=>{clearTimeout(timer);fail('CURL_SPAWN_ERROR');});
    child.stdin.on('error',()=>{child.kill('SIGKILL');fail('CURL_INPUT_ERROR');});
    child.on('close',code=>{
      clearTimeout(timer);
      if(tooLarge)return fail('CURL_RESPONSE_TOO_LARGE');
      if(code!==0)return fail(`CURL_EXIT_${code??'SIGNAL'}`);
      try{
        const raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
        const split=raw.lastIndexOf('\n'),statusText=raw.slice(split+1);
        if(split<0||!/^\d{3}$/.test(statusText)||Number(statusText)<100||Number(statusText)>599)throw Error('Missing status');
        accept({status:Number(statusText),text:raw.slice(0,split)});
      }catch{fail('CURL_INVALID_RESPONSE');}
    });
    child.stdin.end(`Authorization: Bearer ${key.trim()}\n`);
  });
  }finally{await rm(folder,{recursive:true,force:true});}
}
