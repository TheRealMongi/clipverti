async page => {
 const overlay=".shell-nav-link {\n  min-height: calc(var(--spacing) * 9);\n  height: calc(var(--spacing) * 9);\n  padding-inline: calc(var(--spacing) * 4);\n  border-radius: var(--radius-icon);\n  color: var(--muted-foreground);\n  font-size: var(--text-small);\n}\n.shell-buy {\n  height: calc(var(--spacing) * 9);\n  min-height: calc(var(--spacing) * 9);\n  padding-inline: calc(var(--spacing) * 4.5);\n}\n.shell-avatar {\n  width: calc(var(--spacing) * 9);\n  height: calc(var(--spacing) * 9);\n  padding: 0;\n  border-color: var(--input);\n  background: var(--card);\n}\n.shell-avatar [data-slot=\"avatar\"] {\n  width: calc(var(--spacing) * 7);\n  height: calc(var(--spacing) * 7);\n}\n.shell-avatar svg {\n  width: calc(var(--spacing) * 5);\n  height: calc(var(--spacing) * 5);\n}\n",results=[];
 for(const theme of ['light','dark'])for(const width of [1440,390]){
  const c=await page.context().browser().newContext({viewport:{width,height:900},colorScheme:theme,reducedMotion:'reduce'});
  try{
   const p=await c.newPage();await p.bringToFront();await p.goto('http://192.168.18.32:8788/');await p.locator('[data-fixture-ready=true]').waitFor({state:'attached',timeout:45000});await p.evaluate(()=>document.fonts.ready);
   const read=()=>p.evaluate(()=>({header:document.querySelector('.shell-desktop-inner').getBoundingClientRect().height,nav:document.querySelector('.shell-desktop-nav').getBoundingClientRect().height,link:document.querySelector('.shell-nav-link').getBoundingClientRect().height,buy:document.querySelector('.shell-buy').getBoundingClientRect().height,account:document.querySelector('.shell-avatar').getBoundingClientRect().height,mobile:[...document.querySelectorAll('.shell-mobile-tab,.shell-mobile-header,.shell-context-actions')].map(e=>({height:e.getBoundingClientRect().height,width:e.getBoundingClientRect().width,display:getComputedStyle(e).display})),overflow:document.documentElement.scrollWidth>innerWidth}));
   const before=await read();if(width===1440)await p.screenshot({path:'docs/task-2.17/navbar-revision/before-'+theme+'.png',clip:{x:0,y:0,width,height:96}});
   await p.addStyleTag({content:overlay});await p.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await Promise.all([...document.querySelectorAll('.shell-nav-link,.shell-buy,.shell-avatar')].flatMap(e=>e.getAnimations()).map(a=>a.finished.catch(()=>{})));});const after=await read();
   if(width===1440)await p.screenshot({path:'docs/task-2.17/navbar-revision/proposed-'+theme+'.png',clip:{x:0,y:0,width,height:96}});
   const unchangedMobile=JSON.stringify(before.mobile)===JSON.stringify(after.mobile);
   results.push({theme,width,before,after,unchangedMobile,passed:unchangedMobile&&!after.overflow&&(width>=1024?(before.header===56&&after.header===56&&after.nav===42&&after.link===36&&after.buy===36&&after.account===36):(before.header===0&&after.header===0))});
  }finally{await c.close();}
 }
 return{passed:results.every(x=>x.passed),results,scope:'Chromium CSS-injection design preview only; application source and owner fixture unchanged. Not a physical Firefox regression pass.'};
}
