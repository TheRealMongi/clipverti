async page => {
 const results=[];let stage='start';
 const ensure=(ok,message,data)=>{if(!ok)throw new Error(message+': '+JSON.stringify(data));};
 for(const theme of ['light','dark'])for(const [name,width,height] of [['phone',390,844],['narrow',320,740],['landscape',844,390]]){
  const context=await page.context().browser().newContext({viewport:{width,height},colorScheme:theme});const p=await context.newPage();
  try{
   stage='load '+name+' '+theme;await p.goto('http://127.0.0.1:8788');await p.waitForSelector('[data-fixture-ready=true]',{state:'attached',timeout:30000});
   await p.evaluate(landscape=>{const s=document.querySelector('.responsive-shell');s.style.setProperty('--shell-safe-top','24px');s.style.setProperty('--shell-safe-bottom','20px');if(landscape){s.style.setProperty('--shell-safe-left','44px');s.style.setProperty('--shell-safe-right','44px');}},name==='landscape');
   stage='safe area and tall actions';await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fixture-configure',{detail:{tall:true}})));
   await p.waitForFunction(()=>Number.parseFloat(document.querySelector('.responsive-shell').style.getPropertyValue('--shell-action-height'))===document.querySelector('.shell-context-actions').getBoundingClientRect().height);
   const safe=await p.evaluate(()=>{const box=s=>{const r=document.querySelector(s).getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom,height:r.height}};return{header:box('.shell-mobile-inner'),tabs:box('.shell-mobile-tabs'),tab:box('.shell-mobile-tab'),actions:box('.shell-context-actions'),heading:box('.fixture-heading'),scrollWidth:document.documentElement.scrollWidth,width:innerWidth,height:innerHeight}});
   ensure(safe.header.y===24&&safe.heading.y>=safe.header.bottom,'top safe inset',safe);
   ensure(safe.tabs.height===84&&safe.tab.bottom<=height-20,'home indicator safe inset',safe);
   ensure(safe.tabs.y-safe.actions.bottom>=7.9,'tall actions overlap tabs',safe);
   ensure(safe.scrollWidth<=width,'safe area overflow',safe);
   if(name==='landscape')ensure(safe.actions.x>=44&&safe.actions.right<=width-44,'side safe inset',safe);
   await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
   const end=await p.evaluate(()=>({last:document.querySelector('.fixture-last').getBoundingClientRect().bottom,actions:document.querySelector('.shell-context-actions').getBoundingClientRect().top}));
   ensure(end.last<=end.actions-8,'tall actions cover last control',end);
   await p.screenshot({path:`docs/task-2.12/safe-${name}-${theme}.png`});
   // Exercise the visualViewport listener with synthetic keyboard-size measurements.
   stage='keyboard clearance';await p.getByLabel('Local draft title').fill('Keyboard clearance');
   await p.evaluate(()=>{const v=visualViewport;Object.defineProperty(v,'height',{configurable:true,get:()=>Math.max(100,innerHeight-200)});v.dispatchEvent(new Event('resize'));});
   await p.waitForSelector('.responsive-shell[data-keyboard-open=true]',{state:'attached'});
   ensure(await p.locator('.shell-mobile-tabs').isHidden()&&await p.locator('.shell-context-actions').isHidden(),'keyboard bars still exposed',name);
   await p.getByLabel('Local draft title').blur();await p.waitForSelector('.responsive-shell[data-keyboard-open=false]',{state:'attached'});
   ensure(await p.locator('.shell-mobile-tabs').isVisible(),'blur did not restore navigation',name);
   await p.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});
   await p.getByLabel('Local draft title').focus();
   await p.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>Math.max(100,innerHeight-200)});Object.defineProperty(visualViewport,'scale',{configurable:true,get:()=>2});visualViewport.dispatchEvent(new Event('resize'));});
   await p.waitForSelector('.responsive-shell[data-keyboard-open=false]',{state:'attached'});
   ensure(await p.locator('.shell-mobile-tabs').isVisible(),'pinch zoom mistaken for keyboard',name);
   await p.evaluate(()=>{delete visualViewport.height;delete visualViewport.scale;visualViewport.dispatchEvent(new Event('resize'));document.activeElement.blur();});
   stage='optional actions and navigation';await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fixture-configure',{detail:{actions:false}})));
   await p.waitForSelector('.responsive-shell[data-has-actions=false]',{state:'attached'});
   ensure(await p.locator('.shell-context-actions').count()===0,'actions slot not removed',name);
   await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fixture-configure',{detail:{actions:true}})));
   await p.waitForFunction(()=>Number.parseFloat(document.querySelector('.responsive-shell').style.getPropertyValue('--shell-action-height'))===document.querySelector('.shell-context-actions').getBoundingClientRect().height);
   for(const destination of ['Projects','Credits','Account']){
    await p.locator('.shell-mobile-tabs').getByRole('link',{name:destination,exact:true}).click();
    await p.waitForURL('**/?view='+destination.toLowerCase());await p.waitForSelector('[data-fixture-ready=true]',{state:'attached',timeout:30000});
    ensure(await p.locator('.shell-mobile-tabs [aria-current=page]').innerText()===destination,'destination active state',destination);
    ensure(await p.locator('.shell-context-actions').count()===0,'unexpected page actions',destination);
   }
   ensure(await p.getByRole('button',{name:'Sign out',exact:true}).isVisible(),'mobile account signout missing',name);
   results.push({name,theme,passed:true,safe,end,tallActions:true,keyboardSimulation:true,blurRestore:true,zoomIgnored:true,optionalActions:true,destinations:3});
  }catch(error){await p.screenshot({path:`docs/task-2.12/clearance-failure-${name}-${theme}.png`}).catch(()=>{});return{passed:false,stage,error:String(error),completed:results};}finally{await context.close();}
 }
 return{passed:true,physicalKeyboardOrNotchClaim:false,variants:results};
}
