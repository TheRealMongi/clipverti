async page => {
 const context=await page.context().browser().newContext({viewport:{width:390,height:900},colorScheme:'light'}),p=await context.newPage(),observations=[];
 const snapshot=async stage=>observations.push({stage,time:Date.now(),...await p.evaluate(async()=>{
  const registrations=await navigator.serviceWorker.getRegistrations();
  return{url:location.href,controller:navigator.serviceWorker.controller?{url:navigator.serviceWorker.controller.scriptURL,state:navigator.serviceWorker.controller.state}:null,registrations:registrations.map(r=>({scope:r.scope,active:r.active?{url:r.active.scriptURL,state:r.active.state}:null,waiting:r.waiting?{url:r.waiting.scriptURL,state:r.waiting.state}:null,installing:r.installing?{url:r.installing.scriptURL,state:r.installing.state}:null})),caches:await caches.keys(),ui:document.querySelector('[data-testid=pwa-state]')?.textContent};})});
 try{
  await p.goto('http://127.0.0.1:8789/account');await p.waitForSelector('[data-testid=pwa-state]',{timeout:30000});await snapshot('initial rendered');
  try{await p.waitForFunction(async()=>{const r=await navigator.serviceWorker.getRegistration();return r?.active?.state==='activated';},undefined,{timeout:15000});}catch(error){observations.push({stage:'activation wait',error:String(error)});}
  await snapshot('after activation wait');
  await p.reload();await p.waitForSelector('[data-testid=pwa-state]',{timeout:30000});await snapshot('after reload');
  try{await p.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),undefined,{timeout:10000});}catch(error){observations.push({stage:'controller wait',error:String(error)});}
  await snapshot('after controller wait');
  return{diagnosticOnly:true,applicationChanged:false,observations};
 }finally{await context.close();}
}
