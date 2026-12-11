async page => {
 const browser=page.context().browser(),results=[];
 const check=(ok,label)=>{if(!ok)throw Error(label)};
 let waitNumber=0;
 const completedWaits=[];
 const wait=async(p,value)=>{
  const stage=++waitNumber;
  try{await p.locator('[data-testid=appearance]').waitFor({state:'visible',timeout:30000});await p.waitForFunction(v=>document.querySelector('[data-testid=appearance]')?.textContent===v,value,{timeout:5000});completedWaits.push({stage,target:value});}
  catch(error){
   const observed=await p.evaluate(()=>({appearance:document.querySelector('[data-testid=appearance]')?.textContent??null,deviceDark:matchMedia('(prefers-color-scheme: dark)').matches,rootDark:document.documentElement.classList.contains('dark'),beforeMount:window.__appearanceBeforeMount,storedChoice:(()=>{try{return localStorage.getItem('clipverti-appearance')}catch{return 'storage-denied'}})()}));
   throw Error('Theme transition diagnostic: '+JSON.stringify({stage,target:value,observed,completedWaits,error:String(error)}));
  }
 };
 const choose=async(p,label)=>{await p.getByRole('button',{name:'Appearance',exact:true}).click();await p.getByRole('menuitemradio',{name:label,exact:true}).click();};
 const context=await browser.newContext({viewport:{width:390,height:900},colorScheme:'dark',reducedMotion:'reduce'});
 try {
  const first=await context.newPage();await first.goto('http://127.0.0.1:8788/');await wait(first,'system:dark');
  check(await first.evaluate(()=>window.__appearanceBeforeMount.dark),'Default startup did not follow device');
  await first.emulateMedia({colorScheme:'light'});await wait(first,'system:light');
  await choose(first,'Dark');await wait(first,'dark:dark');await first.reload();await wait(first,'dark:dark');
  check(await first.evaluate(()=>window.__appearanceBeforeMount.dark),'Remembered dark startup lost');
  await first.emulateMedia({colorScheme:'dark'});await first.emulateMedia({colorScheme:'light'});await wait(first,'dark:dark');
  const second=await context.newPage();await second.goto('http://127.0.0.1:8788/');await wait(second,'dark:dark');await choose(second,'Light');await wait(first,'light:light');
  await first.bringToFront();await first.getByRole('button',{name:'Appearance',exact:true}).focus();await first.keyboard.press('Enter');await first.getByRole('menu').waitFor();
  await first.waitForFunction(()=>document.querySelector('[role=menu]')?.contains(document.activeElement)&&document.activeElement?.getAttribute('role')==='menuitemradio',undefined,{timeout:5000});
  await first.keyboard.press('End');await first.waitForFunction(()=>document.activeElement?.getAttribute('role')==='menuitemradio'&&document.activeElement?.textContent?.trim()==='System',undefined,{timeout:5000});check(await first.getByRole('menuitemradio',{name:'System',exact:true}).evaluate(e=>e===document.activeElement),'End did not focus System');await first.keyboard.press('Enter');await wait(first,'system:light');await wait(second,'system:dark');
  await first.evaluate(()=>localStorage.clear());await wait(second,'system:dark');
  results.push({defaultSystem:true,liveDeviceChanges:true,explicitChoiceSurvivesDeviceChanges:true,persistedAcrossReload:true,startupBeforeReact:true,crossTabSynchronized:true,keyboardRadioSelection:true,storageClearHandled:true});
 }finally{await context.close();}
 const denied=await browser.newContext({viewport:{width:390,height:900},colorScheme:'dark'});
 try {
  await denied.addInitScript(()=>{
   const get=Storage.prototype.getItem,set=Storage.prototype.setItem;
   Storage.prototype.getItem=function(key){if(key==='clipverti-appearance')throw new DOMException('Denied','SecurityError');return get.call(this,key);};
   Storage.prototype.setItem=function(key,value){if(key==='clipverti-appearance')throw new DOMException('Denied','SecurityError');return set.call(this,key,value);};
  });
  const p=await denied.newPage();await p.goto('http://127.0.0.1:8788/');await wait(p,'system:dark');
  check(await p.evaluate(()=>window.__appearanceBeforeMount.dark),'Denied storage startup did not follow device');
  await choose(p,'Light');await wait(p,'light:light');await p.emulateMedia({colorScheme:'light'});await p.emulateMedia({colorScheme:'dark'});await wait(p,'light:light');
  results.push({deniedStorageStartup:true,deniedStorageCurrentChoiceUsable:true,inMemoryChoiceSurvivesDeviceChanges:true});
 }finally{await denied.close();}
 return{passed:true,results,scope:'Isolated local gallery; no live accounts, provider calls or uploads'};
}
