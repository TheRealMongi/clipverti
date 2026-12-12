async page => {
 const browser=page.context().browser(), results=[], errors=[];
 const states=['projects','processing','ready','failed','credits','insufficient','payment-pending','payment-cancelled','empty','loading','load-error','not-found','offline','session-expired'];
 for(const width of [1440,390])for(const theme of ['light','dark']){
 const c=await browser.newContext({viewport:{width,height:width===390?844:1000},reducedMotion:'reduce'});
 try{const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));
 for(const state of states){await p.goto(`http://192.168.18.32:8789/?screen=${state}&theme=${theme}`);await p.waitForSelector('html[data-design-ready=true]');await p.evaluate(()=>document.fonts.ready);await p.waitForFunction(t=>(document.documentElement.classList.contains('dark')?'dark':'light')===t,theme);
 const d=await p.evaluate(()=>({noOverflow:document.documentElement.scrollWidth<=innerWidth,interLoaded:document.fonts.check('16px Inter'),title:document.querySelector('main h1')?.textContent,theme:document.documentElement.classList.contains('dark')?'dark':'light',buttons:[...document.querySelectorAll('main button')].filter(e=>e.getBoundingClientRect().width>0).map(e=>({label:e.textContent,height:e.getBoundingClientRect().height}))}));
 await p.screenshot({path:`/media/dlaminimongi/Storage/devs/clipverti/docs/task-2.18/screens/${state}-${width===390?'mobile':'desktop'}-${theme}.png`,fullPage:true});results.push({width,requestedTheme:theme,state,...d,passed:d.noOverflow&&d.interLoaded&&d.theme===theme&&!!d.title&&d.buttons.every(b=>b.height>=44)});}
 }finally{await c.close()}}
 return {passed:results.every(r=>r.passed)&&errors.length===0,results,errors,scope:'Design-only render/layout review, not functional production verification; no external services connected.'};
}
