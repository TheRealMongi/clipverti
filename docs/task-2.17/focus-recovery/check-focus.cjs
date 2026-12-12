async page=>{
 const mobileBaseline={"light": [{"height": 57, "width": 390, "display": "block"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 74, "width": 358, "display": "flex"}], "dark": [{"height": 57, "width": 390, "display": "block"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 57, "width": 88.5, "display": "flex"}, {"height": 74, "width": 358, "display": "flex"}]};const results=[],errors=[];
 const clear=()=>{const e=document.querySelector('.video-picker-button');if(!e)return false;const r=e.getBoundingClientRect(),h=document.querySelector('.shell-desktop-header').getBoundingClientRect(),a=document.querySelector('.shell-context-actions')?.getBoundingClientRect();return document.activeElement===e&&r.top>=h.bottom&&r.bottom<=(a?.height?a.top:innerHeight)&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));};
 const snapshot=async p=>p.locator('.video-picker-button').evaluate(e=>{const r=e.getBoundingClientRect(),h=document.querySelector('.shell-desktop-header').getBoundingClientRect(),a=document.querySelector('.shell-context-actions')?.getBoundingClientRect();return{focused:document.activeElement===e,visibleFocus:e.matches(':focus-visible'),scrollY,top:r.top,bottom:r.bottom,headerBottom:h.bottom,headerHeight:h.height,actionTop:a?.height?a.top:innerHeight,actionHeight:a?.height||0,margin:parseFloat(getComputedStyle(e).scrollMarginTop)};});
 for(const theme of ['light','dark'])for(const height of [900,600]){
  const c=await page.context().browser().newContext({viewport:{width:1366,height},colorScheme:theme,reducedMotion:'reduce'});
  try{
   const p=await c.newPage();await p.bringToFront();p.on('pageerror',e=>errors.push(e.message));await p.goto('http://192.168.18.32:8788/');await p.locator('[data-fixture-ready=true]').waitFor({state:'attached',timeout:45000});await p.evaluate(()=>document.fonts.ready);
   await p.keyboard.press('Tab');await p.keyboard.press('Enter');await p.waitForFunction(()=>document.activeElement?.id==='workspace-content');
   const button=p.getByRole('button',{name:'Choose a video',exact:true});
   const before=await button.evaluate(e=>{window.scrollTo(0,0);const r=e.getBoundingClientRect(),a=document.querySelector('.shell-context-actions').getBoundingClientRect(),h=document.querySelector('.shell-desktop-header').getBoundingClientRect();return{top:r.top,bottom:r.bottom,actionTop:a.top,clearance:Math.max(0,parseFloat(getComputedStyle(e).scrollMarginTop)-h.height)};});
   await button.evaluate(e=>e.focus({preventScroll:true}));await p.waitForFunction(clear,undefined,{timeout:3000});
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const corrected=await snapshot(p),expectedScroll=Math.max(0,before.bottom-(before.actionTop-Math.max(0,corrected.margin-corrected.headerHeight)));
   const minimumScroll=Math.abs(corrected.scrollY-expectedScroll)<=1;
   await button.evaluate(e=>{e.blur();e.focus({preventScroll:true});});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const stable=await snapshot(p),noExtraScroll=stable.scrollY===corrected.scrollY;
   await p.setViewportSize({width:1366,height:500});await p.waitForFunction(clear,undefined,{timeout:3000});const resized=await snapshot(p);
   const oldActionHeight=resized.actionHeight;await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fixture-configure',{detail:{tall:true}})));
   await p.waitForFunction(old=>document.querySelector('.shell-context-actions').getBoundingClientRect().height>old,oldActionHeight,{timeout:3000});await p.waitForFunction(clear,undefined,{timeout:3000});const taller=await snapshot(p);
   await p.screenshot({path:'docs/task-2.17/focus-recovery/corrected-'+theme+'-'+height+'.png'});
   await button.evaluate(e=>{e.blur();window.scrollTo(0,0);e.focus({preventScroll:true});e.blur();});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const staleTargetGuard=await p.evaluate(()=>scrollY===0);
   await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fixture-configure',{detail:{actions:false}})));await p.locator('.shell-context-actions').waitFor({state:'detached'});
   await button.evaluate(e=>{window.scrollTo(0,500);e.focus({preventScroll:true});});await p.waitForFunction(clear,undefined,{timeout:3000});const noActions=await snapshot(p);
   await p.goto('http://192.168.18.32:8788/?view=account');await p.locator('[data-fixture-ready=true]').waitFor({state:'attached',timeout:45000});await p.locator('.shell-sign-out').waitFor();
   await p.keyboard.press('Tab');
   await p.evaluate(()=>{window.__focusCleanupScrollCalls=[];const original=window.scrollBy.bind(window);window.scrollBy=(...args)=>{window.__focusCleanupScrollCalls.push(args);return original(...args);};document.querySelector('#fixture-title').focus({preventScroll:true});document.querySelector('.shell-sign-out').click();});
   await p.getByRole('status').filter({hasText:'Signed out (local fixture)'}).waitFor();await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const cleanup=await p.evaluate(()=>({mainGone:!document.querySelector('main'),scrollCalls:window.__focusCleanupScrollCalls.length}));
   results.push({theme,height,before,corrected,minimumScroll,noExtraScroll,resized,taller,staleTargetGuard,noActions,cleanup,passed:minimumScroll&&noExtraScroll&&staleTargetGuard&&cleanup.mainGone&&cleanup.scrollCalls===0});
  }finally{await c.close();}
 }
 for(const theme of ['light','dark']){
  const c=await page.context().browser().newContext({viewport:{width:390,height:900},colorScheme:theme});
  try{const p=await c.newPage();await p.goto('http://192.168.18.32:8788/');await p.locator('[data-fixture-ready=true]').waitFor({state:'attached',timeout:45000});await p.evaluate(()=>document.fonts.ready);const geometry=await p.evaluate(()=>[...document.querySelectorAll('.shell-mobile-tab,.shell-mobile-header,.shell-context-actions')].map(e=>({height:e.getBoundingClientRect().height,width:e.getBoundingClientRect().width,display:getComputedStyle(e).display})));results.push({theme,width:390,geometry,passed:JSON.stringify(geometry)===JSON.stringify(mobileBaseline[theme])});}finally{await c.close();}
 }
 return{passed:results.every(r=>r.passed)&&errors.length===0,results,errors,scope:'Compiled source regression: forced no-native-scroll, minimal scroll, dynamic height, resize, stale target, unmount and mobile geometry. Physical Firefox confirmation remains separate.'};
}
