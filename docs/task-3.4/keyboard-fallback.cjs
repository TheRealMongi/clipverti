async page=>{
  const app='https://upload-ui-fixture.clipverti.test',r2=`https://${'1'.repeat(32)}.r2.cloudflarestorage.com`,root='/media/dlaminimongi/Storage/devs/clipverti/.cache/task-3.4-ui-review',assets=["/sw.js", "/offline.html", "/_headers", "/index.html", "/icons/icon-512.png", "/icons/icon-192.png", "/icons/maskable-512.png", "/icons/favicon-16.png", "/icons/apple-touch-icon.png", "/icons/favicon-32.png", "/assets/gallery-UYvcDfR9.css", "/assets/gallery-C0K8Wdjk.js", "/assets/index-D-ZB8uKW.js", "/assets/586e57b3d60ee73a-s.p-mqLzvy-Z.woff2", "/brand/clipverti-maskable.svg", "/brand/clipverti-mark.svg", "/brand/google-g.png"];
  const results=[];
  for(const mode of ['unsupported','denied']){
    const viewport=mode==='unsupported'?{width:1440,height:1000}:{width:390,height:844};
    const context=await page.context().browser().newContext({viewport,serviceWorkers:'block',reducedMotion:'reduce'});
    let held,starts=0,phase='setup';const errors=[],unexpected=[];
    try{
      await context.addInitScript(mode=>{window.wakeAttempts=0;Object.defineProperty(navigator,'wakeLock',{configurable:true,value:mode==='unsupported'?undefined:{async request(){window.wakeAttempts++;throw Error('System declined');}}});},mode);
      await context.route('**/*',async route=>{
        const req=route.request(),u=new URL(req.url());
        if(req.method()==='GET'&&u.origin===app&&u.pathname==='/')return route.fulfill({path:root+'/index.html',contentType:'text/html'});
        if(req.method()==='GET'&&u.origin===app&&assets.includes(u.pathname))return route.fulfill({path:root+u.pathname,contentType:{js:'application/javascript',css:'text/css',woff2:'font/woff2',svg:'image/svg+xml',png:'image/png'}[u.pathname.split('.').pop()]});
        if(u.origin===app&&u.pathname==='/api/auth/session')return route.fulfill({json:{user:{id:'owner-a'}}});
        if(u.origin===app&&u.pathname==='/api/uploads'&&req.method()==='POST'){
          starts++;const input=req.postDataJSON(),id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
          return route.fulfill({json:{uploadId:id,requestId:input.requestId,sizeBytes:32,partSizeBytes:16777216,maxBytes:5000000000,expiresAt:Date.now()+86400000,urlExpiresAt:Date.now()+900000,headers:{'Content-Type':'application/octet-stream'},parts:[{partNumber:1,offset:0,sizeBytes:32,url:`${r2}/synthetic-private-media/users/owner-a/projects/${id}/source?uploadId=test&partNumber=1&X-Amz-Expires=900`}]}});
        }
        if(u.origin===r2&&req.method()==='PUT')return new Promise(resolve=>{held=async()=>{try{await route.abort('connectionreset');}catch{}resolve();};});
        if(u.origin===r2&&req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':app,'Access-Control-Allow-Methods':'PUT','Access-Control-Allow-Headers':'Content-Type'}});
        unexpected.push(u.pathname);return route.abort();
      });
      const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.dismiss());await p.goto(app+'/?theme='+(mode==='denied'?'dark':'light'),{waitUntil:'networkidle'});
      const choose=p.getByRole('button',{name:'Choose a video',exact:true});await choose.waitFor();
      phase='keyboard picker';let tabs=0;
      while(!(await choose.evaluate(el=>el===document.activeElement))&&tabs<30){await p.keyboard.press('Tab');tabs++;}
      if(tabs===30)throw Error('Picker unreachable by Tab');
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const bounds=await choose.evaluate(el=>{const r=el.getBoundingClientRect(),a=document.querySelector('.shell-context-actions').getBoundingClientRect();return {top:r.top,bottom:r.bottom,actionTop:a.top,focusVisible:el.matches(':focus-visible')};});
      if(!bounds.focusVisible||bounds.top<0||bounds.bottom>bounds.actionTop)throw Error('Focused picker obscured: '+JSON.stringify(bounds));
      const outsideDropPrevented=await p.evaluate(()=>{const dt=new DataTransfer();dt.items.add(new File(['x'],'outside.mp4'));return !document.body.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));});
      if(!outsideDropPrevented)throw Error('Outside drop allowed file navigation');
      const chooserEvent=p.waitForEvent('filechooser');await p.keyboard.press('Enter');const chooser=await chooserEvent;
      const requestEvent=p.waitForRequest(req=>new URL(req.url()).origin===r2&&req.method()==='PUT');await chooser.setFiles({name:'keyboard.mp4',mimeType:'video/mp4',buffer:Buffer.alloc(32,65)});await requestEvent;
      phase='wake fallback';const pause=p.getByRole('button',{name:'Pause upload',exact:true});await pause.waitFor();
      if(!await p.getByText('Keep this page open until',{exact:false}).isVisible())throw Error('Reminder missing when wake lock unavailable');
      await pause.focus();await p.keyboard.press('Space');if(held)await held();await p.getByRole('button',{name:'Resume upload',exact:true}).waitFor();
      const attempts=await p.evaluate(()=>window.wakeAttempts);if((mode==='unsupported'&&attempts!==0)||(mode==='denied'&&attempts<1)||starts!==1)throw Error('Wake fallback changed upload behavior');
      phase='disabled environment';await p.goto(app+'/?disabled=1',{waitUntil:'networkidle'});await p.getByRole('alert').filter({hasText:'Video upload is unavailable right now.'}).waitFor();
      if(await p.locator('input[type=file]').count()||starts!==1||errors.length||unexpected.length)throw Error('Disabled upload or error contract failed');
      results.push({mode,viewport,passed:true,tabStopsToPicker:tabs,focusBounds:bounds,outsideDropPrevented,nativeChooserOpenedByEnter:true,uploadStartedDespiteWakeDenial:true,wakeAttempts:attempts,pauseBySpace:true,disabledEnvironmentHasNoPicker:true,pageErrors:errors,unexpectedRequests:unexpected});
    }catch(error){results.push({mode,passed:false,phase,error:String(error),starts,pageErrors:errors,unexpectedRequests:unexpected});return {passed:false,results};}
    finally{if(held)await held();await context.close();}
  }
  return {passed:results.length===2&&results.every(r=>r.passed),realCloudRequests:0,results};
}
