// Prepared diagnostic only; not executed. No application/API mutation.
async page => {
 const context=await page.context().browser().newContext({viewport:{width:1440,height:900},colorScheme:'dark',reducedMotion:'reduce'});
 try{
  const p=await context.newPage();await p.bringToFront();
  await p.goto('http://127.0.0.1:8788/?view=account');
  await p.locator('[data-fixture-ready=true]').waitFor({state:'attached',timeout:45000});
  await p.evaluate(()=>document.fonts.ready);
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await p.keyboard.press('Tab');
  const samples=[],deadline=Date.now()+2000;
  do{
   const snapshot=await p.locator('.shell-skip').evaluate(e=>{
    const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    return{focused:document.activeElement===e,activeTag:document.activeElement?.tagName,activeText:document.activeElement?.textContent?.trim().slice(0,100),top:r.top,bottom:r.bottom,left:r.left,right:r.right,transform:s.transform,transition:s.transition,outline:s.outline,visibility:document.visibilityState,hasFocus:document.hasFocus(),ready:document.documentElement.dataset.fixtureReady,visible:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth};
   });samples.push({elapsed:2000-(deadline-Date.now()),...snapshot});
   if(snapshot.focused&&snapshot.visible)break;
   await new Promise(r=>setTimeout(r,100));
  }while(Date.now()<deadline);
  await p.screenshot({path:'docs/task-2.15/skip-visibility-diagnostic.png'});
  await p.keyboard.press('Enter');
  const mainFocus=await p.locator('main').evaluate(e=>e===document.activeElement);
  return{samples,mainFocus,visibilityObserved:samples.some(s=>s.focused&&s.visible),scope:'Single dark desktop diagnostic; no broad test retry or app changes.'};
 }finally{await context.close();}
}
