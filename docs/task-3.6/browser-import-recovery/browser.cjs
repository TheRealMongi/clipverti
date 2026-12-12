async page=>{
 const fs=await import('node:fs/promises'),path=await import('node:path'),assert=(await import('node:assert/strict')).default;
 const root='/media/dlaminimongi/Storage/devs/clipverti',build=path.join(root,'.cache/task-3.6-runtime'),origin='http://127.0.0.1:8793',id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',storageOrigin=`https://${'1'.repeat(32)}.r2.cloudflarestorage.com`;
 const browser=page.context().browser(),results=[],errors=[],unexpected=[];let calls={uploads:0,parts:0,completions:0};
 const contexts=[];
 try{
  for(const viewport of [{width:1440,height:1000},{width:390,height:844}])for(const theme of ['light','dark']){
   let saved=null;
   const setup=async(owner='creator-a')=>{
    const c=await browser.newContext({viewport,serviceWorkers:'block',reducedMotion:'reduce'});contexts.push(c);
    await c.route('**/*',async r=>{
     const req=r.request(),u=new URL(req.url()),method=req.method(),json=(data,status=200)=>r.fulfill({status,contentType:'application/json',headers:{'Cache-Control':'no-store'},body:JSON.stringify(data)});
     if(u.origin===storageOrigin){assert.equal(method,'PUT');assert.equal(owner,'creator-a');calls.parts++;return r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Expose-Headers':'ETag',ETag:`"${'a'.repeat(32)}"`}});}
     if(u.origin!==origin){unexpected.push(u.origin+u.pathname);return r.abort();}
     if(u.pathname==='/api/auth/session')return json({user:{id:owner,email:`${owner}@example.com`}});
     if(u.pathname==='/api/uploads'&&method==='POST'){
      calls.uploads++;const value=req.postDataJSON(),now=Date.now();return json({uploadId:id,requestId:value.requestId,sizeBytes:value.sizeBytes,partSizeBytes:16777216,maxBytes:5000000000,expiresAt:now+86400000,urlExpiresAt:now+900000,headers:{'Content-Type':'application/octet-stream'},parts:[{partNumber:1,offset:0,sizeBytes:value.sizeBytes,url:`${storageOrigin}/private-media/users/${owner}/projects/${id}/source?uploadId=fixture&partNumber=1&X-Amz-Expires=900`}]});
     }
     if(u.pathname==='/api/uploads/complete'&&method==='POST'){
      calls.completions++;const value=req.postDataJSON();assert.equal(value.parts.length,1);saved={id,title:'Creative journeys',fileName:'Creative journeys.mp4',createdAt:Date.now(),updatedAt:Date.now(),state:'waiting',sizeBytes:null,durationMs:null,reason:null};return json({projectId:id},202);
     }
     if(u.pathname==='/api/projects'){
      const q=(u.searchParams.get('q')||'').trim().toLowerCase();return json({projects:owner==='creator-a'&&saved&&saved.title.toLowerCase().includes(q)?[saved]:[],nextCursor:null});
     }
     if(u.pathname.startsWith('/api/projects/'))return owner==='creator-a'&&saved&&u.pathname.endsWith('/'+id)?json({project:saved}):json({error:'Not found'},404);
     if(u.pathname.startsWith('/api/')){unexpected.push(u.pathname);return r.abort();}
     let file=u.pathname.startsWith('/assets/')||u.pathname.startsWith('/brand/')||u.pathname.startsWith('/icons/')?path.join(build,u.pathname):path.join(build,'index.html');
     assert.ok(file.startsWith(build+'/'));
     try{const body=await fs.readFile(file),ext=path.extname(file),contentType={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png'}[ext]||'application/octet-stream';return r.fulfill({status:200,body,contentType});}catch(e){unexpected.push(u.pathname);return r.abort();}
    });return c;
   };
   const c=await setup(),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
   const screenshot=async(state)=>{
    await p.evaluate(()=>document.fonts.ready);const measurements=await p.evaluate(()=>({theme:document.documentElement.classList.contains('dark')?'dark':'light',overflow:document.documentElement.scrollWidth>innerWidth,buttons:[...document.querySelectorAll('main [data-slot="button"]')].filter(e=>e.getBoundingClientRect().width>0).map(e=>({text:e.textContent,height:e.getBoundingClientRect().height})),gridColumns:document.querySelector('.project-detail-grid')?getComputedStyle(document.querySelector('.project-detail-grid')).gridTemplateColumns:null}));
    assert.equal(measurements.theme,theme);assert.equal(measurements.overflow,false);assert.ok(measurements.buttons.every(b=>b.height>=44));assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
    const shot=`docs/task-3.6/runtime/screens/${viewport.width}-${theme}-${state}.png`;await p.screenshot({path:path.join(root,shot),fullPage:true});return {state,...measurements,screenshot:shot};
   };
   const screens=[];
   await p.goto(origin+'/projects?theme='+theme);await p.getByRole('heading',{name:'Your videos start here',exact:true}).waitFor();screens.push(await screenshot('empty'));
   await p.goto(origin+'/new?theme='+theme);await p.locator('input[type=file]').waitFor({state:'attached'});await p.locator('input[type=file]').setInputFiles({name:'Creative journeys.mp4',mimeType:'video/mp4',buffer:Buffer.alloc(32)});
   await p.waitForURL(origin+'/projects/'+id);await p.getByRole('heading',{name:'Waiting to check',exact:true}).waitFor();screens.push(await screenshot('waiting'));
   const second=await setup(),other=await second.newPage();other.on('pageerror',e=>errors.push(e.message));await other.goto(origin+'/projects/'+id+'?theme='+theme);await other.getByRole('heading',{name:'Waiting to check',exact:true}).waitFor();
   saved={...saved,state:'checking',sizeBytes:32};await p.reload();await p.getByRole('heading',{name:'Checking your video',exact:true}).waitFor();screens.push(await screenshot('checking'));
   saved={...saved,state:'checked',durationMs:200};await p.getByRole('heading',{name:'Video checked',exact:true}).waitFor({timeout:12000});await other.getByRole('heading',{name:'Video checked',exact:true}).waitFor({timeout:12000});screens.push(await screenshot('checked'));
   await p.reload();await p.getByRole('heading',{name:'Video checked',exact:true}).waitFor();
   await p.getByRole('link',{name:'Back to projects',exact:true}).first().click();await p.getByRole('heading',{name:'Creative journeys',exact:true}).waitFor();screens.push(await screenshot('list'));
   const search=p.getByRole('searchbox',{name:'Search projects'});await search.fill('no match');await p.getByRole('heading',{name:'No matching projects',exact:true}).waitFor();await search.fill('Creative');await p.getByRole('heading',{name:'Creative journeys',exact:true}).waitFor();
   await search.focus();const focus=await search.evaluate(e=>({focused:document.activeElement===e,rect:JSON.parse(JSON.stringify(e.getBoundingClientRect())),height:innerHeight,header:document.querySelector('.shell-desktop-header')?.getBoundingClientRect().bottom||0}));assert.equal(focus.focused,true);assert.ok(focus.rect.top>=0&&focus.rect.bottom<=focus.height);if(viewport.width>=1024)assert.ok(focus.rect.top>=focus.header);
   for(const state of ['rejected','unconfirmed']){saved={...saved,state,reason:state==='rejected'?'too_long':'unavailable'};await p.goto(origin+'/projects/'+id);await p.getByRole('heading',{name:state==='rejected'?'Video not accepted':'Check not confirmed',exact:true}).waitFor();screens.push(await screenshot(state));if(state==='unconfirmed')assert.equal(await p.getByRole('link',{name:'Contact support',exact:true}).getAttribute('href'),'mailto:support@example.com');}
   const foreign=await setup('creator-b'),fp=await foreign.newPage();await fp.goto(origin+'/projects/'+id);await fp.getByRole('heading',{name:'Project not found',exact:true}).waitFor();assert.equal(await fp.getByText('Creative journeys',{exact:true}).count(),0);
   results.push({viewport,theme,passed:true,sameAccountTwoContexts:true,serverStatusPolling:true,reload:true,foreignAccountNeutral404:true,search:true,focus,screens});
   await c.close();await second.close();await foreign.close();
  }
  assert.equal(calls.uploads,4);assert.equal(calls.parts,4);assert.equal(calls.completions,4);return {passed:true,results,calls,pageErrors:errors,unexpectedRequests:unexpected,externalServiceCalls:0,scope:'Real production components and synthetic intercepted APIs/storage; backend SQLite and signed-probe behavior separately covered by332 passing tests.'};
 }catch(e){return {passed:false,error:String(e),results,calls,pageErrors:errors,unexpectedRequests:unexpected};}finally{for(const c of contexts)await c.close().catch(()=>{});}
}
