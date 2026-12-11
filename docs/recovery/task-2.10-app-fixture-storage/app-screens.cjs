async page => {
 const browser=page.context().browser(),results=[],runtimeErrors=[];let mutations=0;
 const check=(ok,label)=>{if(!ok)throw Error(label)};
 for(const width of [1440,390,320])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width,height:900},colorScheme:theme==='dark'?'light':'dark',reducedMotion:'reduce'});
  try{
   await context.addInitScript(t=>{if(localStorage.getItem('clipverti-appearance')===null)localStorage.setItem('clipverti-appearance',t);},theme);
   await context.route('**/api/**',async route=>{
    if(route.request().method()!=='GET'){mutations++;return route.abort();}
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/account')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({state:'active',email:'review@example.invalid'})});
    return route.fulfill({status:401,contentType:'application/json',body:JSON.stringify({error:'Local verification session'})});
   });
   const p=await context.newPage();p.on('pageerror',e=>runtimeErrors.push(e.message));
   await p.goto('http://127.0.0.1:8787/login');const trigger=p.getByRole('button',{name:'Appearance',exact:true});await trigger.waitFor();
   await p.waitForFunction(t=>document.documentElement.classList.contains('dark')===(t==='dark'),theme);
   check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Login overflows '+width+'/'+theme);
   await trigger.click();await p.getByRole('menuitemradio',{name:theme==='dark'?'Dark':'Light',exact:true}).waitFor();
   await p.waitForFunction(()=>{const menu=document.querySelector('[data-slot=dropdown-menu-content]');return menu&&getComputedStyle(menu).transform==='none'&&menu.getAnimations().every(a=>a.playState!=='running');});
   const box=await p.getByRole('menu').boundingBox();check(box&&box.x>=15&&box.x+box.width<=width-15,'Login menu leaves gutters');
   await p.keyboard.press('Escape');check(await trigger.evaluate(e=>e===document.activeElement),'Login menu focus return');
   await p.screenshot({path:'/media/dlaminimongi/Storage/devs/clipverti/docs/task-2.10/browser/login-'+width+'-'+theme+'.png',fullPage:true});
   await p.goto('http://127.0.0.1:8787/account');await p.getByRole('heading',{name:'Account settings',exact:true}).waitFor();await p.getByText('review@example.invalid',{exact:true}).waitFor();
   check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Account overflows '+width+'/'+theme);
   await p.getByRole('button',{name:'Appearance',exact:true}).click();const opposite=theme==='dark'?'Light':'Dark';await p.getByRole('menuitemradio',{name:opposite,exact:true}).click();
   await p.waitForFunction(t=>document.documentElement.classList.contains('dark')===(t==='dark'),opposite.toLowerCase());
   await p.reload();await p.getByText('review@example.invalid',{exact:true}).waitFor();check(await p.evaluate(t=>document.documentElement.classList.contains('dark')===(t==='dark'),opposite.toLowerCase()),'Account choice not remembered');
   await p.getByRole('button',{name:'Appearance',exact:true}).click();await p.getByRole('menuitemradio',{name:theme==='dark'?'Dark':'Light',exact:true}).click();await p.waitForFunction(t=>document.documentElement.classList.contains('dark')===(t==='dark'),theme);
   check(await p.getByRole('button',{name:'Delete account',exact:true}).isVisible(),'Delete entry lost');check(await p.getByRole('alertdialog').count()===0,'Deletion confirmation unexpectedly opened');
   await p.screenshot({path:'/media/dlaminimongi/Storage/devs/clipverti/docs/task-2.10/browser/account-'+width+'-'+theme+'.png',fullPage:true});
   results.push({width,theme,loginAndAccountRendered:true,noOverflow:true,menuGuttersAndFocus:true,accountThemePersistsAfterReload:true,destructiveConfirmationNeverOpened:true});
  }finally{await context.close();}
 }
 check(runtimeErrors.length===0,'App runtime errors: '+runtimeErrors.join(';'));check(mutations===0,'Unexpected API mutation');
 return{passed:true,results,runtimeErrors,apiMutationRequests:mutations,backend:'Native local Worker pages/assets; browser GET API mocks; no real login/delete/email/upload/provider request'};
}
