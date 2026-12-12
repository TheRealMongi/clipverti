async page=>{
  const c=await page.context().browser().newContext({serviceWorkers:'block',reducedMotion:'reduce'}),results=[],errors=[],unexpected=[];
  try{
    await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin==='http://127.0.0.1:8792'&&r.request().method()==='GET')return r.continue();unexpected.push(u.origin+u.pathname);return r.abort();});
    const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
    for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
      await p.setViewportSize(viewport);
      for(const theme of ['light','dark'])for(const state of ['list','checking','checked','rejected','unconfirmed']){
        const response=await p.goto(`http://127.0.0.1:8792/?screen=${state}&theme=${theme}`,{waitUntil:'networkidle'});
        await p.locator('h1').waitFor();await p.evaluate(()=>document.fonts.ready);
        const check=await p.evaluate(()=>({theme:document.documentElement.classList.contains('dark')?'dark':'light',overflow:document.documentElement.scrollWidth>innerWidth,font:document.fonts.check('16px Inter'),heading:document.querySelector('h1').innerText,buttons:[...document.querySelectorAll('main [data-slot=button]')].filter(e=>e.getBoundingClientRect().width>0).map(e=>({text:e.textContent,height:e.getBoundingClientRect().height})),cardOverflow:[...document.querySelectorAll('.detail-grid [data-slot=card],.project')].some(e=>e.scrollWidth>e.clientWidth+1)}));
        const path=`/media/dlaminimongi/Storage/devs/clipverti/docs/task-3.6/design/screens/${viewport.width}-${theme}-${state}.png`;
        await p.screenshot({path,fullPage:true});
        const passed=response?.status()===200&&check.theme===theme&&!check.overflow&&!check.cardOverflow&&check.font&&check.buttons.every(b=>b.height>=44)&&errors.length===0&&unexpected.length===0;
        results.push({viewport,theme,state,passed,...check,screenshot:path});
        if(!passed)return {passed:false,results,pageErrors:errors,unexpectedRequests:unexpected};
      }
    }
    return {passed:results.length===20,results,pageErrors:errors,unexpectedRequests:unexpected,serviceCalls:0};
  }finally{await c.close();}
}
