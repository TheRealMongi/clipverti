async page => {
 const browser=page.context().browser(),results=[];
 const cases=[{path:'/login',saved:'dark',device:'light',dark:true},{path:'/login',saved:'light',device:'dark',dark:false},{path:'/login',saved:null,device:'dark',dark:true},{path:'/account',saved:'dark',device:'light',dark:true}];
 for(const test of cases){
  const context=await browser.newContext({viewport:{width:390,height:900},colorScheme:test.device});
  try{
   await context.addInitScript(saved=>{
    if(saved===null)localStorage.removeItem('clipverti-appearance');else localStorage.setItem('clipverti-appearance',saved);
    window.__firstThemePaints=[];
    new PerformanceObserver(list=>{for(const entry of list.getEntries())window.__firstThemePaints.push({name:entry.name,startTime:entry.startTime,dark:document.documentElement.classList.contains('dark'),bodyBackground:document.body?getComputedStyle(document.body).backgroundColor:null});}).observe({type:'paint',buffered:true});
   },test.saved);
   await context.route('**/_next/**/*.js',async route=>{await new Promise(r=>setTimeout(r,600));await route.continue();});
   await context.route('**/api/**',route=>route.fulfill({status:401,contentType:'application/json',body:'{}'}));
   const p=await context.newPage();await p.bringToFront();await p.goto('http://127.0.0.1:8787'+test.path);await p.getByRole('button',{name:'Appearance',exact:true}).waitFor();
   await p.waitForFunction(()=>window.__firstThemePaints.some(p=>p.name==='first-contentful-paint'));
   const paints=await p.evaluate(()=>window.__firstThemePaints);const first=paints.find(p=>p.name==='first-contentful-paint');
   if(first.dark!==test.dark)throw Error('First theme paint mismatch: '+JSON.stringify({test,paints}));
   const expectedBackground=test.dark?'rgb(0, 0, 0)':'rgb(242, 242, 247)';
   if(first.bodyBackground!==expectedBackground)throw Error('First body background mismatch: '+JSON.stringify({test,paints}));
   results.push({...test,passed:true,paints});
  }finally{await context.close();}
 }
 return{passed:true,results,localScriptDelayMs:600,scope:'Native local Worker first paint; no account mutation/login/email/upload/provider request'};
}
