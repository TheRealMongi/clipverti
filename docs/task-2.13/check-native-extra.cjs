async page => {
 const origin='http://127.0.0.1:8787',browser=page.context().browser(),results=[];let stage='start';const ensure=(ok,message,data)=>{if(!ok)throw Error(message+': '+JSON.stringify(data));};
 for(const mode of ['registration-denied','standalone','lifecycle']){
  const context=await browser.newContext({viewport:{width:390,height:900},colorScheme:'dark'});let p=await context.newPage();
  await context.route('**/api/**',route=>route.fulfill({status:route.request().url().endsWith('/api/account')?200:401,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:route.request().url().endsWith('/api/account')?JSON.stringify({state:'active',email:'you@example.com'}):'{}'}));
  try{
   if(mode==='registration-denied')await p.addInitScript(()=>{Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{register:()=>Promise.reject(new Error('fixture denied'))}});Object.defineProperty(Storage.prototype,'getItem',{configurable:true,value:()=>{throw new Error('fixture storage denied');}});Object.defineProperty(Storage.prototype,'setItem',{configurable:true,value:()=>{throw new Error('fixture storage denied');}});});
   if(mode==='standalone')await p.addInitScript(()=>Object.defineProperty(navigator,'standalone',{configurable:true,value:true}));
   stage=mode+' load';await p.goto(origin+'/account');await p.getByText('you@example.com',{exact:true}).waitFor();
   if(mode==='registration-denied'){
    await p.getByText('Installation may be unavailable in this browser. You can keep using Clipverti here.',{exact:true}).waitFor();await p.getByRole('button',{name:'How to install',exact:true}).click();await p.getByRole('dialog').waitFor();await p.keyboard.press('Escape');await p.getByRole('dialog').waitFor({state:'hidden'});ensure(await p.evaluate(()=>document.documentElement.classList.contains('dark')),'denied storage lost system theme',mode);
   }else if(mode==='standalone'){
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));ensure(await p.locator('.pwa-install-card').count()===0,'standalone still offered install',mode);
   }else{
    stage='native activation';await p.waitForFunction(async()=>Boolean((await navigator.serviceWorker.getRegistration())?.active),undefined,{timeout:30000});await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    const initial=p;p=await context.newPage();await p.goto(origin+'/account');await p.getByText('you@example.com',{exact:true}).waitFor();await p.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),undefined,{timeout:30000});await initial.close();
    await p.evaluate(async()=>{await navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'});await navigator.serviceWorker.ready;document.documentElement.dataset.nativeUpdateMarker='preserved';window.nativeUpdateRegistration=await navigator.serviceWorker.register('/_pwa-native-update.js',{scope:'/',updateViaCache:'none'});});
    stage='native waiting update notice';await p.waitForFunction(()=>typeof window.nativeUpdateRegistration?.waiting?.scriptURL==='string',undefined,{timeout:30000});await p.getByText('Update available',{exact:true}).waitFor();
    const lifecycle=await p.evaluate(()=>({controller:navigator.serviceWorker.controller?.scriptURL,waiting:window.nativeUpdateRegistration.waiting?.scriptURL,marker:document.documentElement.dataset.nativeUpdateMarker}));ensure(lifecycle.controller.endsWith('/sw.js')&&lifecycle.waiting.endsWith('/_pwa-native-update.js')&&lifecycle.marker==='preserved','native update takeover',lifecycle);await p.screenshot({path:'docs/task-2.13/native-update-notice.png',fullPage:true});
   }
   results.push({mode,passed:true});
  }catch(error){return{passed:false,stage,error:String(error),completed:results,observed:await p.locator('body').innerText().catch(()=>null)};}finally{await context.close();}
 }
 return{passed:true,results,mutations:'No real account or installation operations'};
}
