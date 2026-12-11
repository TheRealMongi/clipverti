async page => {
 const results=[],errors=[];
 for(const width of [1440,390,320])for(const theme of ['light','dark']){
  const c=await page.context().browser().newContext({viewport:{width,height:900},colorScheme:theme,reducedMotion:'reduce'});
  try{
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
   await p.bringToFront();
   await p.goto('http://127.0.0.1:8788/?view=account');
   await p.locator('[data-fixture-ready=true]').waitFor({state:'attached',timeout:45000});
   await p.evaluate(()=>document.fonts.ready);
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await p.keyboard.press('Tab');
   await p.waitForFunction(()=>{const e=document.querySelector('.shell-skip');if(!e)return false;const r=e.getBoundingClientRect();return e===document.activeElement&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;},undefined,{timeout:2000});
   const skip=await p.locator('.shell-skip').evaluate(e=>{const r=e.getBoundingClientRect();return e===document.activeElement&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;});
   await p.keyboard.press('Enter');
   const mainFocus=await p.locator('main').evaluate(e=>document.activeElement===e);
   const appearance=p.getByRole('button',{name:'Appearance: System',exact:true});
   await appearance.focus();await p.keyboard.press('Enter');
   await p.getByRole('menu').waitFor();
   await p.waitForFunction(()=>document.activeElement?.closest('[role=menu]'));
   await p.keyboard.press('Home');
   await p.waitForFunction(()=>document.activeElement?.textContent.trim()==='Light');
   await p.keyboard.press('ArrowDown');
   await p.waitForFunction(()=>document.activeElement?.textContent.trim()==='Dark');
   await p.keyboard.press('End');
   await p.waitForFunction(()=>document.activeElement?.textContent.trim()==='System');
   await p.keyboard.press('Escape');
   const returned=await appearance.evaluate(e=>document.activeElement===e);
   // Traverse controls with real Tab/Space events; no file dialog or API action.
   const field=p.getByRole('textbox',{name:'Local draft title'});
   await field.focus();await p.keyboard.press('Tab');
   const checkboxFocus=await p.getByRole('checkbox').evaluate(e=>e===document.activeElement);
   await p.keyboard.press('Space');const checkboxChecked=await p.getByRole('checkbox').isChecked();
   await p.keyboard.press('Tab');
   const switchFocus=await p.getByRole('switch').evaluate(e=>e===document.activeElement);
   await p.keyboard.press('Space');const switchChecked=await p.getByRole('switch').isChecked();
   await p.keyboard.press('Tab');
   await p.getByRole('button',{name:'Last content control'}).evaluate(async e=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{})));});
   const last=await p.getByRole('button',{name:'Last content control'}).evaluate(e=>{
    const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    const points=[[r.x+r.width/2,r.y+r.height/2],[r.x+2,r.y+2],[r.right-2,r.bottom-2]];
    return {focused:e===document.activeElement,visible:points.some(([x,y])=>x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&e.contains(document.elementFromPoint(x,y))),outline:s.outline,solid:s.outlineStyle==='solid'&&parseFloat(s.outlineWidth)>=2,opaque:s.outlineColor===s.getPropertyValue('--ring').trim()||!s.outlineColor.includes('/')&&!s.outlineColor.startsWith('rgba')};
   });
   await p.keyboard.press('Shift+Tab');await p.keyboard.press('Shift+Tab');await p.keyboard.press('Shift+Tab');
   const backwards=await field.evaluate(e=>{const r=e.getBoundingClientRect();return document.activeElement===e&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
   // Verify action-slot clearance as well as the account-only shell.
   await p.goto('http://127.0.0.1:8788/?view=new');
   await p.locator('[data-fixture-ready=true]').waitFor({state:'attached',timeout:45000});
   await p.getByRole('switch').focus();await p.keyboard.press('Tab');
   const actionClearance=await p.getByRole('button',{name:'Last content control'}).evaluate(e=>{const r=e.getBoundingClientRect();return e===document.activeElement&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
   const tree=await p.locator('body').ariaSnapshot();
   const layout=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,mainCount:document.querySelectorAll('main').length,positiveTabIndex:[...document.querySelectorAll('[tabindex]')].filter(e=>e.tabIndex>0).length,animations:[...document.querySelectorAll('*')].filter(e=>getComputedStyle(e).animationName!=='none').map(e=>({duration:getComputedStyle(e).animationDuration,iterations:getComputedStyle(e).animationIterationCount}))}));
   await p.screenshot({path:'docs/task-2.15/shell-'+width+'-'+theme+'.png',fullPage:true});
   const passed=skip&&mainFocus&&returned&&checkboxFocus&&checkboxChecked&&switchFocus&&switchChecked&&last.focused&&last.visible&&last.solid&&last.opaque&&backwards&&actionClearance&&!layout.overflow&&layout.mainCount===1&&layout.positiveTabIndex===0;
   results.push({width,theme,passed,skip,mainFocus,returned,checkboxFocus,checkboxChecked,switchFocus,switchChecked,last,backwards,actionClearance,layout,tree});
  }finally{await c.close();}
 }
 return {passed:results.every(r=>r.passed)&&errors.length===0,results,errors,scope:'Isolated fixture; keyboard/menu/label/focus/scroll baseline, no actual account or uploads.'};
}
