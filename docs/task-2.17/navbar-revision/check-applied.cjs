async page=>{
 const expectedMobile={"light": [{"height": 57, "width": 390, "display": "block"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 74, "width": 358, "display": "flex"}], "dark": [{"height": 57, "width": 390, "display": "block"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 74, "width": 358, "display": "flex"}]};const results=[],errors=[];
 for(const theme of ['light','dark'])for(const width of [1440,390]){
  const c=await page.context().browser().newContext({viewport:{width,height:900},colorScheme:theme,reducedMotion:'reduce'});
  try{
   const p=await c.newPage();await p.bringToFront();p.on('pageerror',e=>errors.push(e.message));await p.goto('http://192.168.18.32:8788/');await p.locator('[data-fixture-ready=true]').waitFor({state:'attached',timeout:45000});await p.evaluate(()=>document.fonts.ready);
   const geometry=await p.evaluate(()=>({header:document.querySelector('.shell-desktop-inner').getBoundingClientRect().height,nav:document.querySelector('.shell-desktop-nav').getBoundingClientRect().height,link:document.querySelector('.shell-nav-link').getBoundingClientRect().height,buy:document.querySelector('.shell-buy').getBoundingClientRect().height,account:document.querySelector('.shell-avatar').getBoundingClientRect().height,mobile:[...document.querySelectorAll('.shell-mobile-tab,.shell-mobile-header,.shell-context-actions')].map(e=>({height:e.getBoundingClientRect().height,width:e.getBoundingClientRect().width,display:getComputedStyle(e).display})),overflow:document.documentElement.scrollWidth>innerWidth}));
   let interactions=true,outline=null;
   if(width===1440){
    await p.keyboard.press('Tab');await p.keyboard.press('Enter');
    const trigger=p.getByRole('button',{name:'Account',exact:true});await trigger.focus();
    await trigger.evaluate(async e=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{})));});
    outline=await trigger.evaluate(e=>{const s=getComputedStyle(e);return{style:s.outlineStyle,width:s.outlineWidth,color:s.outlineColor,visible:e.matches(':focus-visible')};});
    await p.keyboard.press('Enter');await p.getByRole('menu').waitFor();await p.waitForFunction(()=>document.activeElement?.closest('[role=menu]'));
    await p.keyboard.press('Home');await p.waitForFunction(()=>document.activeElement?.textContent.trim()==='Your account');
    await p.keyboard.press('End');await p.waitForFunction(()=>document.activeElement?.textContent.trim()==='Sign out');
    await p.keyboard.press('Escape');interactions=await trigger.evaluate(e=>document.activeElement===e);
    await p.screenshot({path:'docs/task-2.17/navbar-revision/validated-'+theme+'.png',clip:{x:0,y:0,width,height:96}});
   }
   const passed=(!geometry.overflow)&&(width===1440?(geometry.header===56&&geometry.nav===42&&geometry.link===36&&geometry.buy===36&&geometry.account===36&&interactions&&outline.visible&&outline.style==='solid'&&parseFloat(outline.width)>=2):JSON.stringify(geometry.mobile)===JSON.stringify(expectedMobile[theme]));
   results.push({theme,width,geometry,interactions,outline,passed});
  }finally{await c.close();}
 }
 return{passed:results.every(r=>r.passed)&&errors.length===0,results,errors,scope:'Focused regression on compiled applied CSS; Chromium, physical Firefox/Chrome owner review still pending.'};
}
