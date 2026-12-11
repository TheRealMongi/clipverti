async page => {
 const results=[],errors=[];const failure=e=>errors.push(e.message);page.on('pageerror',failure);
 const check=(ok,message)=>{if(!ok)throw Error(message)};
 const waitAppearance=async(value)=>page.waitForFunction(v=>document.querySelector('[data-testid=appearance]')?.textContent===v,value);
 async function modal(triggerName,title,role='dialog') {
  const trigger=page.getByRole('button',{name:triggerName,exact:true});await trigger.click();
  const box=page.getByRole(role,{name:title,exact:true});await box.waitFor();
  if(title==='Drawer example')await page.waitForFunction(()=>document.querySelector('[data-slot=drawer-content]')?.contains(document.activeElement));
  if(role==='alertdialog')check(await box.getByRole('button',{name:'Cancel confirmation',exact:true}).evaluate(e=>e===document.activeElement),'Cancel was not initial focus');
  for(let i=0;i<12;i++){await page.keyboard.press('Tab');check(await box.evaluate(e=>e.contains(document.activeElement)),'Focus escaped '+title);}
  await page.keyboard.press('Shift+Tab');check(await box.evaluate(e=>e.contains(document.activeElement)),'Reverse focus escaped '+title);
  await page.keyboard.press('Escape');await box.waitFor({state:'hidden'});check(await trigger.evaluate(e=>e===document.activeElement),'Focus did not return '+title);
 }
 try {
  for(const width of [1440,390])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:1000});await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
   await page.goto('http://127.0.0.1:8788/');await page.evaluate(t=>localStorage.setItem('clipverti-appearance',t),theme);await page.reload();await waitAppearance(theme+':'+theme);
   const boot=await page.evaluate(()=>window.__appearanceBeforeMount);check(boot.dark===(theme==='dark')&&boot.scheme===theme,'Startup theme disagrees');
   check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow');
   check(await page.locator('.flow-steps [aria-current=step]').textContent().then(x=>x.includes('Pick platforms')),'Current step missing');
   const trigger=page.getByRole('button',{name:'Appearance',exact:true});await trigger.click();
   check(await page.getByRole('menuitemradio',{name:theme==='dark'?'Dark':'Light',exact:true}).getAttribute('aria-checked')==='true','Theme radio unselected');
   await page.waitForFunction(()=>{const menu=document.querySelector('[data-slot=dropdown-menu-content]');return menu&&getComputedStyle(menu).transform==='none'&&menu.getAnimations().every(a=>a.playState!=='running');});
   const rows=await page.getByRole('menuitemradio').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().height));check(rows.length===3&&rows.every(h=>h>=48),'Theme touch rows too small');
   await page.keyboard.press('Escape');check(await trigger.evaluate(e=>e===document.activeElement),'Theme focus return');
   const selected=page.getByRole('checkbox',{name:/^Selected option/});await selected.focus();await page.keyboard.press('Space');check(await selected.getAttribute('aria-checked')==='false','Checkbox card Space toggle');
   await selected.press('Space');check(await selected.getAttribute('aria-checked')==='true','Checkbox card restore');
   check(await page.getByRole('checkbox',{name:/^Disabled option/}).isDisabled(),'Disabled card enabled');
   const setting=page.getByRole('switch',{name:'Switch setting',exact:true});
   const off=await setting.evaluate(e=>({fill:getComputedStyle(e).backgroundColor,token:getComputedStyle(document.documentElement).getPropertyValue('--switch-off').trim()}));check(off.fill===(theme==='dark'?'rgb(57, 57, 61)':'rgb(229, 229, 234)'),'Switch off token not applied');await setting.focus();await page.keyboard.press('Space');check(await setting.getAttribute('aria-checked')==='true','Switch keyboard');
   await page.getByRole('radio',{name:'Second radio',exact:true}).check();
   await page.getByRole('combobox',{name:'Select option',exact:true}).click();await page.getByRole('option',{name:'Second option',exact:true}).click();
   await page.getByRole('button',{name:'Bold',exact:true}).click();check(await page.getByRole('button',{name:'Bold',exact:true}).getAttribute('aria-pressed')==='true','Toggle group selection');
   const slider=page.getByRole('slider');await slider.focus();const before=Number(await slider.getAttribute('aria-valuenow'));await page.keyboard.press('ArrowRight');check(Number(await slider.getAttribute('aria-valuenow'))>before,'Slider keyboard');
   await page.getByRole('textbox',{name:'Verification code',exact:true}).fill('123456');
   const input=page.locator('input[type=file]');await input.setInputFiles({name:'fixture.mp4',mimeType:'video/mp4',buffer:Buffer.from([0,0,0,0])});await page.waitForFunction(()=>document.querySelector('[data-testid=files]').textContent==='fixture.mp4');check(await input.inputValue()==='','File input not reset');
   const data=await page.evaluateHandle(()=>{const dt=new DataTransfer();dt.items.add(new File(['x'],'dropped.mp4',{type:'video/mp4'}));return dt;});const drop=page.getByRole('region',{name:'Choose your video',exact:true});
   await drop.dispatchEvent('dragenter',{dataTransfer:data});check(await drop.getAttribute('data-dragging')==='true','Drag highlight');await drop.dispatchEvent('drop',{dataTransfer:data});await page.waitForFunction(()=>document.querySelector('[data-testid=files]').textContent==='dropped.mp4');check(await drop.getAttribute('data-dragging')==='false','Drag highlight stuck');
   await page.getByRole('checkbox',{name:'Disable picker',exact:true}).check();check(await page.getByRole('button',{name:'Choose a video',exact:true}).isDisabled(),'Picker not disabled');await drop.dispatchEvent('drop',{dataTransfer:data});await page.getByRole('checkbox',{name:'Disable picker',exact:true}).uncheck();
   await page.getByRole('checkbox',{name:'Busy picker',exact:true}).check();check(await page.getByRole('button',{name:'Preparing your video…',exact:true}).isDisabled(),'Busy picker not disabled');await page.getByRole('checkbox',{name:'Busy picker',exact:true}).uncheck();
   await page.getByRole('checkbox',{name:'Show picker error',exact:true}).check();await page.getByRole('alert').filter({hasText:'Choose another video and try again.'}).waitFor();await page.getByRole('checkbox',{name:'Show picker error',exact:true}).uncheck();await data.dispose();
   await page.getByRole('button',{name:'Save example',exact:true}).click();await page.getByText('Enter at least three characters.',{exact:true}).waitFor();await page.getByRole('textbox',{name:'Example title',exact:true}).fill('Example');await page.getByRole('button',{name:'Save example',exact:true}).click();await page.getByText('Example validated',{exact:true}).waitFor();
   await modal('Open dialog','Dialog example');await modal('Open alert dialog','Confirmation example','alertdialog');await modal('Open drawer','Drawer example');await modal('Open sheet','Sheet example');
   await page.getByRole('button',{name:'Show tooltip',exact:true}).hover();await page.getByRole('tooltip').waitFor();await page.mouse.move(0,0);await page.keyboard.press('Escape');
   await page.getByRole('button',{name:'Show toast',exact:true}).click();await page.getByText('Example saved',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Next slide',exact:true}).click();check(await page.getByRole('button',{name:'Previous slide',exact:true}).isEnabled(),'Carousel did not advance');
   const handle=page.locator('[data-slot=resizable-handle]');await handle.focus();await page.keyboard.press('ArrowLeft');
   await page.locator('[data-slot=scroll-area-viewport]').evaluate(e=>e.scrollTop=100);check(await page.locator('[data-slot=scroll-area-viewport]').evaluate(e=>e.scrollTop)>0,'Scroll area not scrollable');
   await page.screenshot({path:'/media/dlaminimongi/Storage/devs/clipverti/docs/task-2.10/browser/gallery-'+width+'-'+theme+'.png',fullPage:true});
   results.push({width,theme,allRequiredPrimitivesRendered:true,customControlsPassed:true,modalFocusEscapeReturnPassed:4,themeMenuPassed:true,startupScriptBeforeReactPassed:true});
  }
  check(errors.length===0,'Browser runtime errors: '+errors.join(';'));
  return {passed:true,results,errors,networkScope:'Local gallery only; no account/provider/upload APIs'};
 }finally{page.off('pageerror',failure);}
}
