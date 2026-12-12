async page => {
  const app='https://upload-ui-fixture.clipverti.test',r2=`https://${'1'.repeat(32)}.r2.cloudflarestorage.com`;
  const root='/media/dlaminimongi/Storage/devs/clipverti/.cache/task-3.4-ui-review';
  const assetPaths=["/sw.js", "/offline.html", "/_headers", "/index.html", "/icons/icon-512.png", "/icons/icon-192.png", "/icons/maskable-512.png", "/icons/favicon-16.png", "/icons/apple-touch-icon.png", "/icons/favicon-32.png", "/assets/gallery-UYvcDfR9.css", "/assets/gallery-C0K8Wdjk.js", "/assets/index-D-ZB8uKW.js", "/assets/586e57b3d60ee73a-s.p-mqLzvy-Z.woff2", "/brand/clipverti-maskable.svg", "/brand/clipverti-mark.svg", "/brand/google-g.png"];
  const results=[];
  for(const viewport of [{width:1440,height:1000},{width:390,height:844}])for(const theme of ['light','dark']){
    const context=await page.context().browser().newContext({viewport,serviceWorkers:'block',reducedMotion:'reduce'});
    let phase='initialization',held,allowSecond=false,failCleanup=true;
    const posts=[],puts=[],deletes=[],unexpected=[],errors=[];
    try{
      await context.addInitScript(()=>{
        const stats=window.wakeStats={requested:0,released:0};
        Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{async request(){stats.requested++;const value=new EventTarget();value.released=false;value.release=async()=>{if(!value.released){value.released=true;stats.released++;value.dispatchEvent(new Event('release'));}};return value;}}});
      });
      await context.route('**/*',async route=>{
        const request=route.request(),url=new URL(request.url());
        if(request.method()==='GET'&&url.origin===app&&url.pathname==='/')return route.fulfill({path:root+'/index.html',contentType:'text/html'});
        if(request.method()==='GET'&&url.origin===app&&assetPaths.includes(url.pathname)){
          const ext=url.pathname.split('.').pop();const type={js:'application/javascript',css:'text/css',woff2:'font/woff2',svg:'image/svg+xml',png:'image/png'}[ext];
          return route.fulfill({path:root+url.pathname,contentType:type});
        }
        if(url.origin===app&&url.pathname==='/api/auth/session'&&request.method()==='GET')return route.fulfill({json:{user:{id:'owner-a'}}});
        if(url.origin===app&&url.pathname==='/api/uploads'&&request.method()==='DELETE'){
          deletes.push(request.postDataJSON());return route.fulfill({status:failCleanup?503:204,body:''});
        }
        if(url.origin===app&&url.pathname==='/api/uploads'&&request.method()==='POST'){
          const input=request.postDataJSON();posts.push(input);
          const uploadId='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
          return route.fulfill({json:{uploadId,requestId:input.requestId,sizeBytes:input.sizeBytes,partSizeBytes:16777216,maxBytes:5000000000,expiresAt:Date.now()+86400000,urlExpiresAt:Date.now()+900000,headers:{'Content-Type':'application/octet-stream'},parts:[1,2].map(n=>({partNumber:n,offset:(n-1)*16777216,sizeBytes:n===1?16777216:32,url:`${r2}/synthetic-private-media/users/owner-a/projects/${uploadId}/source?uploadId=synthetic&partNumber=${n}&X-Amz-Expires=900`}))}});
        }
        if(url.origin===r2&&request.method()==='PUT'){
          const part=Number(url.searchParams.get('partNumber'));puts.push({part,bytes:request.postDataBuffer()?.length,cookies:!!request.headers().cookie});
          if(part===2&&!allowSecond)return new Promise(resolve=>{held=async()=>{try{await route.abort('connectionreset');}catch{}resolve();};});
          return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':app,'Access-Control-Expose-Headers':'ETag',ETag:`"${String(part).repeat(32)}"`},body:''});
        }
        if(url.origin===r2&&request.method()==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':app,'Access-Control-Allow-Methods':'PUT','Access-Control-Allow-Headers':'Content-Type'}});
        unexpected.push({method:request.method(),origin:url.origin,path:url.pathname});return route.abort();
      });
      const p=await context.newPage();p.on('pageerror',error=>errors.push(error.message));p.on('dialog',dialog=>dialog.dismiss());
      await p.goto(app+'/?theme='+theme,{waitUntil:'networkidle'});
      await p.getByRole('button',{name:'Choose a video',exact:true}).waitFor();
      const initial=await p.evaluate(()=>({theme:document.documentElement.classList.contains('dark')?'dark':'light',overflow:document.documentElement.scrollWidth>innerWidth,font:document.fonts.check('16px Inter'),input:document.querySelector('input[type=file]').getAttribute('accept'),capture:document.querySelector('input[type=file]').hasAttribute('capture')}));
      if(initial.theme!==theme||initial.overflow||!initial.font||initial.capture)throw Error('Initial theme/layout/font/picker contract failed: '+JSON.stringify(initial));
      const prefix=`/media/dlaminimongi/Storage/devs/clipverti/docs/task-3.4/screens/${viewport.width}-${theme}`;
      await p.screenshot({path:prefix+'-empty.png'});
      phase='invalid selection';
      await p.locator('input[type=file]').setInputFiles({name:'wrong.mkv',mimeType:'video/x-matroska',buffer:Buffer.from('bad')});
      await p.getByRole('alert').filter({hasText:'Choose an MP4 or MOV'}).waitFor();
      const invalidFocused=await p.getByRole('alert').evaluate(el=>el===document.activeElement);
      if(posts.length!==0||!invalidFocused)throw Error('Invalid selection initialized storage or missed error focus');
      phase='begin transfer';
      const secondRequest=p.waitForRequest(r=>new URL(r.url()).origin===r2&&new URL(r.url()).searchParams.get('partNumber')==='2',{timeout:20000});
      if(viewport.width>1000){
        const transfer=await p.evaluateHandle(()=>{const dt=new DataTransfer();dt.items.add(new File([new Uint8Array(16777248).fill(65)],'Synthetic.mp4',{type:'video/mp4',lastModified:1}));return dt;});
        await p.locator('.video-dropzone').dispatchEvent('dragenter',{dataTransfer:transfer});
        const highlighted=await p.locator('.video-dropzone').getAttribute('data-dragging');if(highlighted!=='true')throw Error('Drop highlight missing');
        await p.locator('.video-dropzone').dispatchEvent('drop',{dataTransfer:transfer});await transfer.dispose();
      }else{
        const chooserEvent=p.waitForEvent('filechooser');await p.getByRole('button',{name:'Choose a video',exact:true}).click();
        const chooser=await chooserEvent;await chooser.setFiles({name:'Synthetic.mp4',mimeType:'video/mp4',buffer:Buffer.alloc(16777248,65)});
      }
      await secondRequest;
      await p.getByRole('button',{name:'Pause upload',exact:true}).waitFor();
      if(!await p.getByText('Keep this page open until',{exact:false}).isVisible())throw Error('Missing keep-page-open reminder');
      const active=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,progress:!!document.querySelector('[role=progressbar]'),visiblePercentage:/\d+%/.test(document.querySelector('.upload-source-stack').innerText),wake:window.wakeStats.requested}));
      if(active.overflow||!active.progress||active.visiblePercentage||active.wake<1)throw Error('Active transfer UI contract failed: '+JSON.stringify(active));
      await p.screenshot({path:prefix+'-active.png'});
      phase='pause';await p.getByRole('button',{name:'Pause upload',exact:true}).click();if(held)await held();
      await p.getByRole('button',{name:'Resume upload',exact:true}).waitFor();
      const released=await p.evaluate(()=>window.wakeStats.released>0);if(!released)throw Error('Wake lock retained after pause');
      await p.screenshot({path:prefix+'-paused.png'});
      phase='reload and reselect';await p.reload({waitUntil:'networkidle'});
      await p.getByRole('button',{name:'Choose the same video',exact:true}).waitFor();
      const resumeStart=puts.length;allowSecond=true;
      await p.locator('input[type=file]').setInputFiles({name:'Synthetic.mp4',mimeType:'video/mp4',buffer:Buffer.alloc(16777248,65)});
      await p.getByText('Your video has been transferred and is waiting to be checked.',{exact:true}).waitFor();
      if(JSON.stringify(puts.slice(resumeStart).map(v=>v.part))!=='[2]'||puts.filter(v=>v.part===1).length!==1||new Set(posts.map(v=>v.requestId)).size!==1)throw Error('Reload did not preserve acknowledged chunk/identity');
      if(await p.getByRole('button',{name:'Pause upload',exact:true}).count())throw Error('Active controls retained after transfer');
      await p.screenshot({path:prefix+'-transferred.png'});
      phase='failed cleanup';await p.getByRole('button',{name:'Remove upload',exact:true}).click();
      await p.getByRole('alert').filter({hasText:'We could not remove this upload.'}).waitFor();
      if(await p.getByRole('button',{name:'Choose a video',exact:true}).count())throw Error('Failed cleanup discarded saved upload');
      phase='successful cleanup';failCleanup=false;await p.getByRole('button',{name:'Remove upload',exact:true}).click();
      await p.getByRole('button',{name:'Choose a video',exact:true}).waitFor();
      const final=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,essential:[...document.querySelectorAll('.upload-source-stack button')].filter(e=>e.getBoundingClientRect().width>0).map(e=>({text:e.textContent,height:e.getBoundingClientRect().height})),wake:window.wakeStats}));
      if(final.overflow||final.essential.some(v=>v.height<44)||final.wake.requested!==final.wake.released||unexpected.length||errors.length||puts.some(v=>v.cookies))throw Error('Final layout/resource/network contract failed: '+JSON.stringify({final,unexpected,errors}));
      results.push({viewport,theme,passed:true,initial,invalidFocused,active,wakeReleasedOnPause:released,resumeParts:[2],firstPartUploadedOnce:true,stableUploadIdentity:true,failedCleanupPreservedProgress:true,confirmedCleanupRestoredPicker:true,cleanupRequests:deletes.length,final,pageErrors:errors,unexpectedRequests:unexpected,screenshots:['empty','active','paused','transferred'].map(s=>prefix+'-'+s+'.png')});
    }catch(error){results.push({viewport,theme,passed:false,phase,error:String(error),posts:posts.length,puts:puts.map(v=>v.part),deletes:deletes.length,pageErrors:errors,unexpectedRequests:unexpected});return {passed:false,realCloudRequests:0,results};}
    finally{if(held)await held();await context.close();}
  }
  return {passed:results.length===4&&results.every(r=>r.passed),realCloudRequests:0,syntheticBytesPerFile:16777248,results};
}
