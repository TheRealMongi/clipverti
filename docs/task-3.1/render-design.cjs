async page => {
 const browser=page.context().browser(),results=[],errors=[],interactions=[];
 const states=['empty','uploading','interrupted','checking','ready','platforms','invalid-type','invalid-size','invalid-duration','caption-error','credit-loading','credit-error','insufficient'];
 for(const width of [1440,390])for(const theme of ['light','dark']){
 const c=await browser.newContext({viewport:{width,height:width===390?900:1100},reducedMotion:'reduce'});
 try{const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));
 for(const state of states){await p.goto(`http://192.168.18.32:8790/?screen=${state}&theme=${theme}`);await p.waitForSelector('html[data-design-ready=true]');await p.evaluate(()=>document.fonts.ready);await p.waitForFunction(t=>(document.documentElement.classList.contains('dark')?'dark':'light')===t,theme);
 const d=await p.evaluate(()=>({noOverflow:document.documentElement.scrollWidth<=innerWidth,interLoaded:document.fonts.check('16px Inter'),title:document.querySelector('main h1')?.textContent,theme:document.documentElement.classList.contains('dark')?'dark':'light',buttons:[...document.querySelectorAll('main [data-slot=button],.shell-context-actions>[data-slot=button]')].filter(e=>e.getBoundingClientRect().width>0).map(e=>({label:e.textContent,height:e.getBoundingClientRect().height})),rightsUnchecked:!document.querySelector('#rights')||document.querySelector('#rights').getAttribute('aria-checked')==='false'}));
 await p.screenshot({path:`/media/dlaminimongi/Storage/devs/clipverti/docs/task-3.1/screens/${state}-${width===390?'mobile':'desktop'}-${theme}.png`,fullPage:true});results.push({width,requestedTheme:theme,state,...d,passed:d.noOverflow&&d.interLoaded&&d.theme===theme&&!!d.title&&d.rightsUnchecked&&d.buttons.every(b=>b.height>=44)});}
 await p.goto(`http://192.168.18.32:8790/?screen=platforms&theme=${theme}`);await p.waitForSelector('html[data-design-ready=true]');
 const generate=p.getByRole('button',{name:'Generate clips',exact:true});const before=await generate.isDisabled();await p.getByLabel('TikTok',{exact:false}).check();const withoutRights=await generate.isDisabled();await p.locator('#rights').check();const enabled=await generate.isEnabled();
 const trigger=p.getByRole('button',{name:'Advanced',exact:true});await trigger.click();const dialog=p.getByRole('dialog');await dialog.waitFor();await p.evaluate(async()=>{await Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{})))});
 const box=await dialog.boundingBox();const fits=!!box&&box.x>=0&&box.x+box.width<=width+1;
 await p.screenshot({path:`/media/dlaminimongi/Storage/devs/clipverti/docs/task-3.1/screens/advanced-${width===390?'mobile':'desktop'}-${theme}.png`,fullPage:true});
 await p.getByRole('button',{name:'Done',exact:true}).click();await dialog.waitFor({state:'hidden'});
 interactions.push({width,theme,before,withoutRights,enabled,advancedWithinWidth:fits,passed:before&&withoutRights&&enabled&&fits});
 }finally{await c.close()}}
 return {passed:results.every(r=>r.passed)&&interactions.every(r=>r.passed)&&errors.length===0,results,interactions,errors,scope:'Local design-only render/interaction review. No upload, model, job, payment or auth requests; not production feature verification.'};
}
