async page => {
 const fixture=__PRIVATE_FIXTURE__;
 const app='https://clipverti-web-preview.sandiledlmn.workers.dev', r2='https://7f5b0b8b0b9a6b6ff21ca2ef97a34476.r2.cloudflarestorage.com';
 const c=await page.context().browser().newContext({serviceWorkers:'block',viewport:{width:1280,height:900}});
 let p,expectedPartURL=null,setupPosts=0,cleanupPosts=0,appPosts=0,partPuts=0,setupAttempted=false;
 const blocked=[];let outcome={passed:false,phase:'navigation'};
 try{
  await c.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url()),method=req.method();
   if(url.origin===app&&['GET','HEAD'].includes(method))return route.continue();
   if(url.origin===app&&url.pathname==='/_task32_upload_proof'&&method==='POST'){
    let body;try{body=JSON.parse(req.postData()??'')}catch{return route.abort()}
    if(req.headers()['x-upload-proof']!==fixture.proofToken)return route.abort();
    if(body.action==='setup'&&setupPosts===0&&body.sessionToken===fixture.sessionToken){setupPosts++;return route.continue()}
    if(body.action==='cleanup'&&cleanupPosts===0&&Object.keys(body).join(',')==='action'){cleanupPosts++;return route.continue()}
   }
   if(url.origin===app&&url.pathname==='/api/uploads'&&method==='POST'&&appPosts===0){appPosts++;return route.continue()}
   if(expectedPartURL&&url.href===expectedPartURL&&method==='OPTIONS')return route.continue();
   if(expectedPartURL&&url.href===expectedPartURL&&method==='PUT'&&partPuts===0&&req.postDataBuffer()?.length===32){partPuts++;return route.continue()}
   blocked.push({method,host:url.host,path:url.pathname});return route.abort();
  });
  p=await c.newPage();const health=await p.goto(app+'/api/health',{waitUntil:'domcontentloaded',timeout:45000});
  outcome.healthStatus=health?.status();if(health?.status()!==200)throw Error('HealthUnavailable');
  outcome.phase='setup';setupAttempted=true;
  const setup=await p.evaluate(async({proof,sessionToken,app})=>{
   const r=await fetch(app+'/_task32_upload_proof',{method:'POST',headers:{'Content-Type':'application/json','X-Upload-Proof':proof},body:JSON.stringify({action:'setup',sessionToken}),credentials:'omit',signal:AbortSignal.timeout(45000)});
   return{status:r.status,body:r.status===200?await r.json():null};
  },{proof:fixture.proofToken,sessionToken:fixture.sessionToken,app});
  outcome.setup={status:setup.status,created:setup.body?.created===true,userIdMatches:setup.body?.userId===fixture.userId};
  if(setup.status!==200||!outcome.setup.created||!outcome.setup.userIdMatches)throw Error('SetupNotConfirmed');
  await c.addCookies([{name:'__Host-clipverti_session',value:fixture.sessionToken,domain:new URL(app).hostname,path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  outcome.phase='initiation';
  const started=await p.evaluate(async({app,requestId})=>{
   const r=await fetch(app+'/api/uploads',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({requestId,fileName:'synthetic-upload-proof.mp4',sizeBytes:32,contentType:'video/mp4'}),signal:AbortSignal.timeout(45000)});
   return{status:r.status,body:r.status===200?await r.json():null};
  },{app,requestId:fixture.requestId});
  outcome.initiationStatus=started.status;if(started.status!==200)throw Error('InitiationNotConfirmed');
  const plan=started.body;outcome.phase='plan';
  if(!/^[a-f0-9-]{36}$/.test(plan.uploadId)||plan.sizeBytes!==32||plan.parts?.length!==1||plan.parts[0].partNumber!==1||plan.parts[0].offset!==0||plan.parts[0].sizeBytes!==32||plan.headers?.['Content-Type']!=='application/octet-stream')throw Error('UnexpectedPartPlan');
  const url=new URL(plan.parts[0].url);
  if(url.origin!==r2||url.pathname!==`/clipverti-media-preview/users/${fixture.userId}/projects/${plan.uploadId}/source`||url.searchParams.get('partNumber')!=='1'||!url.searchParams.get('uploadId')||url.searchParams.get('X-Amz-Expires')!=='900')throw Error('UnexpectedPartURL');
  expectedPartURL=url.href;outcome.uploadApplicationId=plan.uploadId;outcome.urlExpirySeconds=900;outcome.phase='part-put';
  const put=await p.evaluate(async({url,headers})=>{
   const body=Uint8Array.from({length:32},(_,i)=>65+i%26);
   const r=await fetch(url,{method:'PUT',headers,body,credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(45000)});
   return{status:r.status,etagExposed:!!r.headers.get('ETag')};
  },{url:expectedPartURL,headers:plan.headers});
  outcome.putStatus=put.status;outcome.etagExposed=put.etagExposed;outcome.confirmedBytes=put.status===200?32:0;
  outcome.passed=put.status===200&&put.etagExposed;outcome.phase='trial-result';
 }catch(error){outcome.errorType=error?.name??'Error';outcome.noAutomaticRetry=true}
 finally{
  if(setupAttempted&&p&&!p.isClosed()){
   try{outcome.cleanup=await p.evaluate(async({app,proof})=>{
    const r=await fetch(app+'/_task32_upload_proof',{method:'POST',headers:{'Content-Type':'application/json','X-Upload-Proof':proof},body:JSON.stringify({action:'cleanup'}),credentials:'omit',signal:AbortSignal.timeout(45000)});
    const body=r.status===200?await r.json():null;
    return{status:r.status,cleaned:body?.cleaned===true,aborted:body?.aborted??null,remaining:body?.remaining??null,passed:r.status===200&&body?.cleaned===true&&body?.remaining?.users===0&&body?.remaining?.sessions===0&&body?.remaining?.uploads===0};
   },{app,proof:fixture.proofToken})}catch(error){outcome.cleanup={passed:false,errorType:error?.name??'Error',noAutomaticRetry:true}}
  }
  await c.close();
 }
 return{...outcome,setupPosts,cleanupPosts,applicationPosts:appPosts,r2PartPuts:partPuts,attemptedBytes:partPuts===1?32:0,blockedRequests:blocked,passed:outcome.passed&&outcome.cleanup?.passed===true&&setupPosts===1&&cleanupPosts===1&&appPosts===1&&partPuts===1&&blocked.length===0,syntheticNonVideo:true,customerMediaUsed:false,objectCompleted:false,jobStarted:false};
}
