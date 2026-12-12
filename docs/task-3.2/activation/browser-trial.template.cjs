async page => {
 const privateFixture=__PRIVATE_FIXTURE__;
 const app='https://clipverti-web-preview.sandiledlmn.workers.dev';
 const r2='https://7f5b0b8b0b9a6b6ff21ca2ef97a34476.r2.cloudflarestorage.com';
 const c=await page.context().browser().newContext({serviceWorkers:'block',viewport:{width:1280,height:900}});
 let appPosts=0,partPuts=0;const blocked=[];
 try{
 await c.addCookies([{name:'__Host-clipverti_session',value:privateFixture.sessionToken,domain:new URL(app).hostname,path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 await c.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),method=req.method();
  if(url.origin===app&&['GET','HEAD'].includes(method))return route.continue();
  if(url.origin===app&&url.pathname==='/api/uploads'&&method==='POST'&&appPosts===0){appPosts++;return route.continue()}
  if(url.origin===r2&&url.pathname.startsWith(`/clipverti-media-preview/users/${privateFixture.userId}/projects/`)&&url.pathname.endsWith('/source')&&url.searchParams.get('partNumber')==='1'&&method==='PUT'&&partPuts===0&&req.postDataBuffer()?.length===32){partPuts++;return route.continue()}
  if(url.origin===r2&&method==='OPTIONS')return route.continue();
  blocked.push({method,host:url.host,path:url.pathname,knownAnalytics:url.origin===app&&url.pathname==='/cdn-cgi/rum'});return route.abort();
 });
 const p=await c.newPage();await p.goto(app+'/login',{waitUntil:'domcontentloaded',timeout:45000});
 const outcome=await p.evaluate(async({requestId,userId,app,r2})=>{
  let phase='initiation';
  try{
   const response=await fetch(app+'/api/uploads',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({requestId,fileName:'synthetic-upload-proof.mp4',sizeBytes:32,contentType:'video/mp4'}),signal:AbortSignal.timeout(45000)});
   if(response.status!==200)return{passed:false,phase,status:response.status};
   const plan=await response.json();phase='plan';
   if(plan.sizeBytes!==32||plan.parts?.length!==1||plan.parts[0].partNumber!==1||plan.parts[0].offset!==0||plan.parts[0].sizeBytes!==32||plan.headers?.['Content-Type']!=='application/octet-stream')return{passed:false,phase};
   const url=new URL(plan.parts[0].url);
   if(url.origin!==r2||url.pathname!==`/clipverti-media-preview/users/${userId}/projects/${plan.uploadId}/source`||url.searchParams.get('partNumber')!=='1'||!url.searchParams.get('uploadId')||url.searchParams.get('X-Amz-Expires')!=='900')return{passed:false,phase};
   phase='part-put';const payload=Uint8Array.from({length:32},(_,i)=>65+i%26);
   const put=await fetch(url.href,{method:'PUT',headers:plan.headers,body:payload,credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(45000)});
   const etag=put.headers.get('ETag');return{passed:put.status===200&&!!etag,phase:'part-result',initiationStatus:response.status,putStatus:put.status,etagExposed:!!etag,bytesSent:32,uploadApplicationId:plan.uploadId,urlExpirySeconds:Number(url.searchParams.get('X-Amz-Expires')),providerUploadIdNotRecorded:true};
  }catch(error){return{passed:false,phase,errorType:error?.name??'Error',outcome:'No automatic retry'}}
 },{requestId:privateFixture.requestId,userId:privateFixture.userId,app,r2});
 return{...outcome,applicationPosts:appPosts,r2PartPuts:partPuts,blockedRequests:blocked,passed:outcome.passed&&appPosts===1&&partPuts===1&&blocked.every(x=>x.knownAnalytics),syntheticNonVideo:true,customerMediaUsed:false};
 }finally{await c.close()}
}
