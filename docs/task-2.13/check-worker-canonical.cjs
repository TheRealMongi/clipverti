async page => {
 const results=[];let stage='start';const origin='http://127.0.0.1:8790';const ensure=(ok,message,data)=>{if(!ok)throw Error(message+': '+JSON.stringify(data));};
 for(const theme of ['light','dark']){
  const context=await page.context().browser().newContext({viewport:{width:390,height:900},colorScheme:theme});let p=await context.newPage();
  try{
   await context.addInitScript(()=>{window.fixtureDeadline=async work=>{let timer;try{return await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Local worker readiness deadline exceeded')),15000);})]);}finally{clearTimeout(timer);}};});
   stage='worker activation '+theme;await p.goto(origin+'/account');await p.waitForFunction(async()=>{const registration=await navigator.serviceWorker.getRegistration();return registration?.active?.state==='activated';},undefined,{timeout:30000});
   stage='ready registration '+theme;await p.evaluate(()=>window.fixtureDeadline(navigator.serviceWorker.ready).then(registration=>({scope:registration.scope,active:registration.active?.state})));stage='fresh controlled document '+theme;const initial=p;p=await context.newPage();await p.goto(origin+'/account');await p.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),undefined,{timeout:30000});await initial.close();await p.getByRole('heading',{name:'Private document fixture',exact:true}).waitFor();
   stage='public credential omission and private bypass';await context.addCookies([{name:'fixture_session',value:'fixture-user-a',url:origin}]);
   const probes=await p.evaluate(async()=>{
    const publicText=await(await fetch('/_next/static/pwa-public-probe.js',{headers:{Authorization:'fixture-only'}})).text();
    await fetch('/_next/static/pwa-private-probe.js');await fetch('/_next/static/pwa-private-probe.js?token=fixture-only');
    const api=await(await fetch('/api/private-probe',{cache:'no-store'})).json();await fetch('/account',{cache:'no-store'});
    const cachesList=await caches.keys();const urls=[];for(const name of cachesList){const cache=await caches.open(name);for(const key of await cache.keys())urls.push(new URL(key.url).pathname+new URL(key.url).search);}return{publicText,api,cachesList,urls};
   });
   ensure(probes.publicText==='const carriedCredentials=false;','credentials leaked into public fetch',probes);
   ensure(probes.urls.includes('/offline')&&probes.urls.includes('/_next/static/pwa-public-probe.js'),'public assets not cached',probes);
   ensure(probes.urls.every(path=>!path.includes('?')&&!path.startsWith('/api/')&&path!='/account'&&!path.includes('private-probe')),'private content cached',probes);
   stage='offline navigation';await context.setOffline(true);
   const offlineProbes=await p.evaluate(async()=>({publicText:await(await fetch('/_next/static/pwa-public-probe.js')).text(),apiFailed:await fetch('/api/private-probe').then(()=>false,()=>true),mediaFailed:await fetch('/test-media/signed.mp4?token=fixture-only').then(()=>false,()=>true)}));
   ensure(offlineProbes.apiFailed&&offlineProbes.mediaFailed&&offlineProbes.publicText==='const carriedCredentials=false;','offline private/public boundary',offlineProbes);
   await p.goto(origin+'/account');await p.getByRole('heading',{name:'You’re offline',exact:true}).waitFor();
   const offline=await p.evaluate(()=>({dark:document.documentElement.classList.contains('dark'),body:document.body.innerText,overflow:document.documentElement.scrollWidth>innerWidth,button:document.querySelector('button').getBoundingClientRect().height,themeColors:[...document.querySelectorAll('meta[name=theme-color]')].map(e=>e.content)}));
   ensure(offline.dark===(theme==='dark')&&!offline.overflow&&offline.button>=48,'offline appearance/layout',offline);
   ensure(!/fixture-only-user|fixture-user-a|you@example|Illustrative identity/.test(offline.body),'offline private identity disclosure',offline);
   await p.screenshot({path:`docs/task-2.13/implemented-offline-mobile-${theme}.png`});
   await context.setOffline(false);await p.getByRole('button',{name:'Try again',exact:true}).click();await p.getByRole('heading',{name:'Private document fixture',exact:true}).waitFor();
   stage='fixture registration settled';await p.evaluate(async()=>{await window.fixtureDeadline(window.pwaFixtureRegistration);await window.fixtureDeadline(navigator.serviceWorker.ready);document.documentElement.dataset.fixtureUpdateMarker='preserved';});stage='waiting update without takeover';
   await p.evaluate(async()=>{window.fixtureUpdateRegistration=await window.fixtureDeadline(navigator.serviceWorker.register('/_pwa-test-update.js',{scope:'/',updateViaCache:'none'}));});
   await p.waitForFunction(()=>{const r=window.fixtureUpdateRegistration;return typeof r?.waiting?.scriptURL==='string'&&r.waiting.scriptURL.endsWith('/_pwa-test-update.js');},undefined,{timeout:30000});
   const update=await p.evaluate(async()=>{const r=window.fixtureUpdateRegistration;return{controller:navigator.serviceWorker.controller?.scriptURL??null,active:r.active?.scriptURL??null,waiting:r.waiting?.scriptURL??null,marker:document.documentElement.dataset.fixtureUpdateMarker};});
   ensure(typeof update.controller==='string'&&update.controller.endsWith('/sw.js')&&typeof update.active==='string'&&update.active.endsWith('/sw.js')&&typeof update.waiting==='string'&&update.waiting.endsWith('/_pwa-test-update.js')&&update.marker==='preserved','update interrupted active app',update);
   results.push({theme,passed:true,probes,offlineProbes,offline,update,realOsInstallation:false});
  }catch(error){await p.screenshot({path:`docs/task-2.13/worker-failure-${theme}.png`}).catch(()=>{});return{passed:false,stage,error:String(error),completed:results,observed:await p.evaluate(async()=>({body:document.body.innerText.slice(-800),controller:navigator.serviceWorker.controller?.scriptURL??null,updateRegistration:window.fixtureUpdateRegistration?{active:window.fixtureUpdateRegistration.active?.scriptURL??null,waiting:window.fixtureUpdateRegistration.waiting?.scriptURL??null,installing:window.fixtureUpdateRegistration.installing?.scriptURL??null}:null,worker:(await navigator.serviceWorker.getRegistration())?.active?.state,cacheNames:await caches.keys()})).catch(()=>null)};}finally{await context.close();}
 }
 return{passed:true,actualCompiledWorker:true,staticFixture:true,uiUpdateNoticeCoveredSeparately:true,variants:results};
}
