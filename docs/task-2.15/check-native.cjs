async page => {
 const results=[],errors=[];let mockedPosts=0,unexpectedMutations=0;
 for(const width of [1440,390,320])for(const theme of ['light','dark']){
  const c=await page.context().browser().newContext({viewport:{width,height:900},colorScheme:theme,reducedMotion:'reduce'});
  try{
   await c.route('**/api/**',async route=>{
    const r=route.request(),path=new URL(r.url()).pathname;
    if(r.method()==='GET')return route.fulfill({status:path==='/api/account'?200:401,contentType:'application/json',body:JSON.stringify(path==='/api/account'?{state:'active',email:'local-review@example.invalid'}:{error:'Local mock'})});
    if(r.method()==='POST'&&path==='/api/auth/request'){mockedPosts++;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({challenge:'a'.repeat(64)})});}
    if(r.method()==='POST'&&path==='/api/auth/verify'){mockedPosts++;return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:'Local invalid-code fixture'})});}
    unexpectedMutations++;return route.abort();
   });
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
   await p.goto('http://127.0.0.1:8787/login');
   const appearance=p.getByRole('button',{name:'Appearance: System',exact:true});await appearance.waitFor();
   await appearance.focus();await p.keyboard.press('Enter');await p.getByRole('menu').waitFor();
   await p.waitForFunction(()=>document.activeElement?.closest('[role=menu]'));
   await p.keyboard.press('Escape');const menuReturn=await appearance.evaluate(e=>e===document.activeElement);
   const email=p.locator('#login-email');await email.focus();
   const emailLabel=await p.getByRole('textbox',{name:'Email address',exact:true}).count();
   await email.fill('local-review@example.invalid');await p.keyboard.press('Enter');
   const code=p.locator('#login-code');await code.waitFor();await p.waitForFunction(()=>document.activeElement?.id==='login-code');
   const codeAccessible=await code.evaluate(e=>({labels:[...e.labels].map(l=>l.textContent),help:e.getAttribute('aria-describedby'),type:e.inputMode,autocomplete:e.autocomplete}));
   await code.fill('000000');await p.keyboard.press('Enter');
   await p.waitForFunction(()=>document.querySelector('#login-code')?.getAttribute('aria-invalid')==='true');
   const errorSemantics=await code.evaluate(e=>{const ids=e.getAttribute('aria-describedby').split(' ');return ids.every(id=>!!document.getElementById(id))&&document.getElementById('login-status').textContent.trim().length>0&&document.getElementById('login-status').getAttribute('aria-live')==='polite';});
   const loginTree=await p.locator('body').ariaSnapshot();
   await p.screenshot({path:'docs/task-2.15/login-'+width+'-'+theme+'.png',fullPage:true});
   await p.goto('http://127.0.0.1:8787/account');
   await p.getByText('local-review@example.invalid',{exact:true}).waitFor();
   const deletion=p.getByRole('button',{name:'Delete account',exact:true});await deletion.focus();await p.keyboard.press('Enter');
   const dialog=p.getByRole('alertdialog');await dialog.waitFor();
   await p.waitForFunction(()=>document.activeElement?.textContent==='Cancel');
   const dialogName=await dialog.getAttribute('aria-labelledby'),dialogDescription=await dialog.getAttribute('aria-describedby');
   const nameReferences=await dialog.evaluate((e,ids)=>ids.every(id=>id&&!!document.getElementById(id)),[dialogName,dialogDescription]);
   const cancelFirst=await p.getByRole('button',{name:'Cancel',exact:true}).evaluate(e=>document.activeElement===e);
   await p.getByLabel('Type DELETE to confirm').fill('DELETE');
   const enabled=await dialog.getByRole('button',{name:'Delete account',exact:true}).isEnabled();
   let trapped=true;
   for(let i=0;i<7;i++){await p.keyboard.press('Tab');trapped&&=await dialog.evaluate(e=>e.contains(document.activeElement));}
   for(let i=0;i<7;i++){await p.keyboard.press('Shift+Tab');trapped&&=await dialog.evaluate(e=>e.contains(document.activeElement));}
   await p.screenshot({path:'docs/task-2.15/delete-'+width+'-'+theme+'.png',fullPage:true});
   await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   const deletionReturn=await deletion.evaluate(e=>e===document.activeElement);
   const how=p.getByRole('button',{name:'How to install',exact:true});await how.waitFor();await how.focus();await p.keyboard.press('Enter');
   const guide=p.getByRole('dialog');await guide.waitFor();await p.waitForFunction(()=>document.querySelector('[role=dialog]')?.contains(document.activeElement));
   let guideTrap=true;for(let i=0;i<5;i++){await p.keyboard.press('Tab');guideTrap&&=await guide.evaluate(e=>e.contains(document.activeElement));}
   const guideName=await guide.getAttribute('aria-labelledby'),guideDescription=await guide.getAttribute('aria-describedby');
   await p.keyboard.press('Escape');await guide.waitFor({state:'hidden'});const guideReturn=await how.evaluate(e=>e===document.activeElement);
   const layout=await p.evaluate(()=>({lang:document.documentElement.lang,overflow:document.documentElement.scrollWidth>innerWidth,mains:document.querySelectorAll('main').length,unlabelledFields:[...document.querySelectorAll('input:not([type=hidden]),textarea,select')].filter(e=>e.checkVisibility()&&!e.labels?.length&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')).length}));
   const accountTree=await p.locator('body').ariaSnapshot();
   const passed=menuReturn&&emailLabel===1&&codeAccessible.labels.length===1&&codeAccessible.help==='code-help'&&errorSemantics&&cancelFirst&&nameReferences&&enabled&&trapped&&deletionReturn&&guideTrap&&!!guideName&&!!guideDescription&&guideReturn&&layout.lang==='en'&&!layout.overflow&&layout.mains===1&&layout.unlabelledFields===0;
   results.push({width,theme,passed,menuReturn,emailLabel,codeAccessible,errorSemantics,cancelFirst,nameReferences,enabled,trapped,deletionReturn,guideTrap,guideReturn,layout,loginTree,accountTree});
  }finally{await c.close();}
 }
 return{passed:results.every(r=>r.passed)&&errors.length===0&&unexpectedMutations===0,results,errors,mockedPosts,unexpectedMutations,scope:'Native local pages with intercepted API fixtures only. No real email/signin/deletion or installation.'};
}
