async page => {
 const browser=page.context().browser();const context=await browser.newContext({viewport:{width:390,height:900},colorScheme:'light'});
 try{
  await context.addInitScript(()=>{
   localStorage.setItem('clipverti-appearance','dark');window.__firstThemePaints=[];
   new PerformanceObserver(list=>{for(const entry of list.getEntries())window.__firstThemePaints.push({name:entry.name,startTime:entry.startTime,dark:document.documentElement.classList.contains('dark'),background:getComputedStyle(document.documentElement).backgroundColor});}).observe({type:'paint',buffered:true});
  });
  await context.route('**/_next/**/*.js',async route=>{await new Promise(r=>setTimeout(r,600));await route.continue();});
  await context.route('**/api/**',route=>route.fulfill({status:401,contentType:'application/json',body:'{}'}));
  const p=await context.newPage();await p.goto('http://127.0.0.1:8787/login');await p.getByRole('button',{name:'Appearance',exact:true}).waitFor();
  await p.waitForFunction(()=>window.__firstThemePaints.some(p=>p.name==='first-contentful-paint'));
  const paints=await p.evaluate(()=>window.__firstThemePaints);const first=paints.find(p=>p.name==='first-contentful-paint');
  if(!first.dark)throw Error('Saved Dark theme absent at first contentful paint: '+JSON.stringify(paints));
  return{passed:true,paints,savedChoice:'dark',devicePreference:'light',localScriptDelayMs:600,scope:'Local Worker login; no app/API mutations'};
 }finally{await context.close();}
}
