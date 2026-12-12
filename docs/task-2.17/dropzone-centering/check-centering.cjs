async page=>{
 const baseline={"light": [{"height": 57, "width": 390, "display": "block"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 74, "width": 358, "display": "flex"}], "dark": [{"height": 57, "width": 390, "display": "block"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 74, "width": 358, "display": "flex"}]},results=[],errors=[];
 const snap=async(p,selector='.video-picker-button')=>p.locator(selector).evaluate(e=>{
  const b=e.getBoundingClientRect(),region=e.closest('[data-focus-region="center"]')?.getBoundingClientRect(),h=document.querySelector('.shell-desktop-header').getBoundingClientRect(),a=document.querySelector('.shell-context-actions')?.getBoundingClientRect();
  const gap=Math.max(0,parseFloat(getComputedStyle(e).scrollMarginTop)-h.height),top=h.bottom+gap,bottom=Math.min(innerHeight,a?.height?a.top:innerHeight)-gap;
  return{focused:document.activeElement===e,scrollY,top:b.top,bottom:b.bottom,visibleTop:top,visibleBottom:bottom,clear:b.top>=top-1&&b.bottom<=bottom+1,region:region?{top:region.top,bottom:region.bottom,height:region.height,fits:region.height<=bottom-top,centreError:(region.top+region.bottom-top-bottom)/2,fullyClear:region.top>=top-1&&region.bottom<=bottom+1}:null};
 });
 const settled=async p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
 for(const theme of ['light','dark'])for(const height of [900,600,350]){
  const c=await page.context().browser().newContext({viewport:{width:1366,height},colorScheme:theme,reducedMotion:'reduce'});
  try{
   const p=await c.newPage();await p.bringToFront();p.on('pageerror',e=>errors.push(e.message));await p.goto('http://192.168.18.32:8788/');await p.locator('[data-fixture-ready=true]').waitFor({state:'attached',timeout:45000});await p.evaluate(()=>document.fonts.ready);
   await p.keyboard.press('Tab');await p.keyboard.press('Enter');await p.waitForFunction(()=>document.activeElement?.id==='workspace-content');
   await p.getByRole('button',{name:'Choose a video',exact:true}).evaluate(e=>{window.scrollTo(0,0);e.focus({preventScroll:true});});await settled(p);const centred=await snap(p);
   const button=p.getByRole('button',{name:'Choose a video',exact:true});await button.evaluate(e=>{e.blur();e.focus({preventScroll:true});});await settled(p);const repeated=await snap(p);const stable=Math.abs(repeated.scrollY-centred.scrollY)<=1;
   if(height===600)await p.screenshot({path:'docs/task-2.17/dropzone-centering/centred-'+theme+'.png'});
   await p.setViewportSize({width:1366,height:500});await settled(p);const resized=await snap(p);
   await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fixture-configure',{detail:{tall:true}})));
   await p.waitForFunction(()=>document.querySelector('.shell-context-actions').getBoundingClientRect().height>74);
   await settled(p);const taller=await snap(p);
   const field=p.locator('#fixture-title');const before=await field.evaluate(e=>({top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom,scrollY}));await field.evaluate(e=>e.focus({preventScroll:true}));await settled(p);const unmarked=await snap(p,'#fixture-title');
   const expectedDelta=before.top<unmarked.visibleTop?before.top-unmarked.visibleTop:Math.max(0,before.bottom-unmarked.visibleBottom);
   const unmarkedMinimum=Math.abs(unmarked.scrollY-(before.scrollY+expectedDelta))<=1;
   const regionOK=centred.region&&(!centred.region.fits||(Math.abs(centred.region.centreError)<=1&&centred.region.fullyClear));
   results.push({theme,height,centred,repeated,stable,resized,taller,unmarked,unmarkedMinimum,passed:centred.focused&&centred.clear&&regionOK&&stable&&resized.clear&&taller.clear&&unmarked.clear&&unmarkedMinimum});
  }finally{await c.close();}
 }
 for(const theme of ['light','dark']){
  const c=await page.context().browser().newContext({viewport:{width:390,height:900},colorScheme:theme});try{const p=await c.newPage();await p.goto('http://192.168.18.32:8788/');await p.locator('[data-fixture-ready=true]').waitFor({state:'attached',timeout:45000});await p.evaluate(()=>document.fonts.ready);const geometry=await p.evaluate(()=>[...document.querySelectorAll('.shell-mobile-tab,.shell-mobile-header,.shell-context-actions')].map(e=>({height:e.getBoundingClientRect().height,width:e.getBoundingClientRect().width,display:getComputedStyle(e).display})));results.push({theme,width:390,geometry,passed:JSON.stringify(geometry)===JSON.stringify(baseline[theme])});}finally{await c.close();}
 }
 return{passed:results.every(r=>r.passed)&&!errors.length,results,errors,scope:'Desktop opt-in dropzone centering at tall/normal/short heights; oversized regions preserve button visibility; unmarked controls retain minimum reveal; mobile geometry unchanged. Owner Firefox retest still required.'};
}
