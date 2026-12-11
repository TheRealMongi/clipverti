async page => {
 const base='file:///media/dlaminimongi/Storage/devs/clipverti/docs/task-2.11/';
 const results=[];const check=(v,m)=>{if(!v)throw Error(m)};
 for(const width of [1440,390])for(const theme of ['light','dark']){
  await page.setViewportSize({width,height:900});await page.goto(base+'shell-preview.html?theme='+theme);await page.evaluate(()=>document.fonts.ready);
  const measured=await page.evaluate(()=>({noOverflow:document.documentElement.scrollWidth<=innerWidth,interLoaded:document.fonts.check('16px Inter'),buttons:[...document.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width>0).map(e=>({label:e.textContent.trim()||e.getAttribute('aria-label'),height:e.getBoundingClientRect().height})),contentBottomPadding:parseFloat(getComputedStyle(document.querySelector('.shell-main')).paddingBottom)}));
  check(measured.noOverflow&&measured.interLoaded,'Design overflow/font');check(measured.buttons.every(b=>b.height>=44),'Design touch target');
  if(width<1024){const tabs=await page.locator('.mobile-tabs').boundingBox(),actions=await page.locator('.context-actions').boundingBox();check(actions.y+actions.height<=tabs.y-7,'Actions overlap navigation');}
  const device=width===1440?'desktop':'mobile';await page.screenshot({path:'/media/dlaminimongi/Storage/devs/clipverti/docs/task-2.11/shell-'+device+'-'+theme+'.png'});
  await page.goto(base+'shell-preview.html?theme='+theme+'&menu=open'+(width===390?'&view=account':''));await page.evaluate(()=>document.fonts.ready);
  const menu=page.locator(width===1440?'.account-popover':'.appearance-menu');const bounds=await menu.boundingBox();check(bounds&&bounds.x>=15&&bounds.x+bounds.width<=width-15,'Menu gutters');
  await page.screenshot({path:'/media/dlaminimongi/Storage/devs/clipverti/docs/task-2.11/'+(width===1440?'account-menu-desktop':'account-mobile')+'-'+theme+'.png'});
  results.push({width,theme,...measured,menuWithinGutters:true});
 }
 for(const width of [320,768,1024]){
  await page.setViewportSize({width,height:900});await page.goto(base+'shell-preview.html?theme=light');check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Responsive design overflow '+width);
 }
 await page.setViewportSize({width:1200,height:900});await page.goto(base+'identity-preview.html');await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:'/media/dlaminimongi/Storage/devs/clipverti/docs/task-2.11/identity-board.png',fullPage:true});
 return{designsRendered:true,results,responsiveWidthsChecked:[320,768,1024],productionCodeChanged:false,identityBoardRendered:true};
}
