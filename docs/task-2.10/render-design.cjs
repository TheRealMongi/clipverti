async page => {
  const results=[];
  for(const width of [1440,390]) for(const theme of ['light','dark']) {
    await page.setViewportSize({width,height:width===390?1400:1100});
    await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.goto('file:///media/dlaminimongi/Storage/devs/clipverti/docs/task-2.10/design-preview.html?theme='+theme);
    await page.evaluate(()=>document.fonts.ready);
    const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,font:getComputedStyle(document.body).fontFamily,interLoaded:document.fonts.check('16px Inter')}));
    if(layout.overflow||!layout.interLoaded)throw Error('Design font/layout check failed');
    const device=width===390?'mobile':'desktop';
    await page.screenshot({path:'/media/dlaminimongi/Storage/devs/clipverti/docs/task-2.10/design-'+device+'-'+theme+'.png',fullPage:true});
    await page.evaluate(()=>document.documentElement.classList.remove('menu-closed'));
    const menu=await page.locator('.menu').boundingBox();
    if(!menu||menu.x<16||menu.x+menu.width>width-15)throw Error('Menu escapes viewport gutters');
    await page.screenshot({path:'/media/dlaminimongi/Storage/devs/clipverti/docs/task-2.10/design-menu-'+device+'-'+theme+'.png',clip:{x:width===390?0:width-400,y:0,width:400>width?width:400,height:330}});
    results.push({width,theme,...layout,menuWithinGutters:true});
  }
  await page.setViewportSize({width:320,height:1000});
  await page.goto('file:///media/dlaminimongi/Storage/devs/clipverti/docs/task-2.10/design-preview.html?theme=light&menu=open');
  const narrow=await page.evaluate(()=>({width:innerWidth,noOverflow:document.documentElement.scrollWidth<=innerWidth}));
  if(!narrow.noOverflow)throw Error('320px design overflow');
  return{revision:2,designArtifactsRendered:true,results,narrow,productionUiImplemented:false};
}
