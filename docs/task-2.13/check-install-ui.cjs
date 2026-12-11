async page => {
 const results=[];let stage='start';const ensure=(ok,message,data)=>{if(!ok)throw Error(message+': '+JSON.stringify(data));};
 for(const theme of ['light','dark'])for(const [name,width,height,ios]of [['desktop',1440,1000,false],['iphone',390,900,true],['android',390,900,false]]){
  const context=await page.context().browser().newContext({viewport:{width,height},colorScheme:theme,...(ios?{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1',hasTouch:true}:{})});
  const p=await context.newPage(),errors=[];p.on('pageerror',error=>errors.push(error.message));
  try{
   await p.addInitScript(()=>{
    const registration={waiting:{state:'installed'},installing:null,addEventListener(){},removeEventListener(){}};
    Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{controller:{},register:async()=>registration}});
   });
   stage='load '+name+' '+theme;await p.goto('http://127.0.0.1:8789/account');
   await p.waitForFunction(()=>{const e=document.querySelector('[data-testid=pwa-state]');return e&&JSON.parse(e.textContent).ready;},{timeout:30000});
   const action=p.getByRole('button',{name:ios?'Show me how':'How to install',exact:true});await action.waitFor();
   ensure(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow',name);
   await p.getByText('Update available',{exact:true}).waitFor();await p.getByRole('button',{name:'Dismiss',exact:true}).click();await p.getByText('Update available',{exact:true}).waitFor({state:'hidden'});
   await p.screenshot({path:`docs/task-2.13/implemented-offer-${name}-${theme}.png`});
   stage='instruction focus trap';await action.click();const dialog=p.getByRole('dialog');await dialog.waitFor();
   await p.waitForFunction(()=>document.activeElement?.closest('[role=dialog]'));
   if(ios)ensure((await dialog.innerText()).includes('Open Clipverti in Safari.'),'iPhone instructions missing',name);
   await dialog.evaluate(async element=>{await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));await Promise.all(element.getAnimations().map(animation=>animation.finished.catch(()=>{})));});
   const buttons=await dialog.getByRole('button').evaluateAll(elements=>elements.map(e=>e.getBoundingClientRect().height));ensure(buttons.every(h=>h>=48),'small instruction target',buttons);
   for(let i=0;i<5;i++){await p.keyboard.press('Tab');ensure(await dialog.evaluate(e=>e.contains(document.activeElement)),'focus escaped',name);}
   for(let i=0;i<5;i++){await p.keyboard.press('Shift+Tab');ensure(await dialog.evaluate(e=>e.contains(document.activeElement)),'backward focus escaped',name);}
   await p.screenshot({path:`docs/task-2.13/implemented-guide-${name}-${theme}.png`});
   await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});await p.waitForFunction(()=>document.activeElement===document.querySelector('.pwa-action'));
   if(!ios){
    stage='single-use pending install';await p.evaluate(()=>{
     window.fixtureInstallCalls=0;const event=new Event('beforeinstallprompt',{cancelable:true});event.prompt=()=>{window.fixtureInstallCalls++;return Promise.resolve();};event.userChoice=new Promise(resolve=>window.fixtureInstallResolve=resolve);window.dispatchEvent(event);
    });
    const install=p.getByRole('button',{name:'Install',exact:true});await install.waitFor();await install.click();await p.getByRole('button',{name:'Opening installer…',exact:true}).waitFor();
    ensure(await p.getByRole('button',{name:'Opening installer…',exact:true}).isDisabled(),'pending not disabled',name);
    await p.locator('.pwa-action').evaluate(e=>{e.click();e.click();});ensure(await p.evaluate(()=>window.fixtureInstallCalls)===1,'native event reused',name);
    await p.evaluate(()=>window.fixtureInstallResolve({outcome:'dismissed'}));await p.getByRole('button',{name:'How to install',exact:true}).waitFor();
    stage='install rejection';await p.evaluate(()=>{const event=new Event('beforeinstallprompt',{cancelable:true});event.prompt=()=>Promise.reject(new Error('fixture failure'));event.userChoice=Promise.resolve({outcome:'dismissed'});window.dispatchEvent(event);});await p.getByRole('button',{name:'Install',exact:true}).click();
    await p.getByText('We couldn’t open installation. You can try your browser’s menu instead.',{exact:true}).waitFor();await p.getByRole('button',{name:'Show instructions',exact:true}).click();await dialog.waitFor();await p.getByRole('button',{name:'Got it',exact:true}).click();await dialog.waitFor({state:'hidden'});
    stage='accepted is not installed';await p.evaluate(()=>{const event=new Event('beforeinstallprompt',{cancelable:true});event.prompt=()=>Promise.resolve();event.userChoice=Promise.resolve({outcome:'accepted'});window.dispatchEvent(event);});await p.getByRole('button',{name:'Install',exact:true}).click();await p.getByRole('button',{name:'How to install',exact:true}).waitFor();ensure(await p.locator('.pwa-install-card').isVisible(),'accepted falsely claimed complete',name);
   }
   stage='actual installed signal';await p.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));await p.locator('.pwa-install-card').waitFor({state:'hidden'});
   ensure(!errors.length,'runtime errors',errors);results.push({name,theme,passed:true,focusTrap:true,escapeReturn:true,largeTargets:true,nativeStates:!ios,updateDismissed:true,installedSignal:true});
  }catch(error){await p.screenshot({path:`docs/task-2.13/install-failure-${name}-${theme}.png`}).catch(()=>{});return{passed:false,stage,error:String(error),completed:results,observed:await p.evaluate(()=>({focus:document.activeElement?.outerHTML,state:document.querySelector('[data-testid=pwa-state]')?.textContent,body:document.body.innerText.slice(-1200)})).catch(()=>null)};}finally{await context.close();}
 }
 return{passed:true,simulatedPlatformOnly:true,realOsInstallation:false,variants:results};
}
