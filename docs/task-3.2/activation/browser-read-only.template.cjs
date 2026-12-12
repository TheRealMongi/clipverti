async page => {
 const proof=__PROOF_TOKEN__;
 const app='https://clipverti-web-preview.sandiledlmn.workers.dev';
 const c=await page.context().browser().newContext({serviceWorkers:'block'});
 try{
  await c.route('**/*',r=>{const u=new URL(r.request().url());return r.request().method()==='GET'&&u.origin===app&&['/api/health','/_task32_upload_proof'].includes(u.pathname)?r.continue():r.abort()});
  const p=await c.newPage(),response=await p.goto(app+'/api/health',{waitUntil:'domcontentloaded',timeout:45000});
  const title=await p.title();const text=await p.locator('body').innerText();const headers=response?.headers()??{};
  const health={path:'/api/health',status:response?.status(),contentType:headers['content-type'],cfMitigated:headers['cf-mitigated']??null,cfRay:headers['cf-ray']??null,title,errorCode:text.match(/error code:\s*(\d+)/i)?.[1]??null};
  if(headers['cf-mitigated']==='challenge'||/just a moment|attention required/i.test(title))return{readOnly:true,health,manualChallengeRequired:true,helperNotRequested:true};
  const helper=await p.evaluate(async({app,proof})=>{
   const r=await fetch(app+'/_task32_upload_proof',{method:'GET',headers:{'X-Upload-Proof':proof},credentials:'omit',signal:AbortSignal.timeout(45000)}),text=await r.text();
   return{path:'/_task32_upload_proof',status:r.status,contentType:r.headers.get('content-type'),cfMitigated:r.headers.get('cf-mitigated'),cfRay:r.headers.get('cf-ray'),errorCode:text.match(/error code:\s*(\d+)/i)?.[1]??null,classification:(()=>{try{JSON.parse(text);return'JSON'}catch{return'text'}})()};
  },{app,proof});return{readOnly:true,health,helper,manualChallengeRequired:helper.cfMitigated==='challenge',postRequests:0,uploads:0};
 }finally{await c.close()}
}
