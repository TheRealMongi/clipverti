async(page)=>{
 await page.unrouteAll({behavior:'wait'});const results=[];
 await page.route('**/api/account',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({state:'active',email:'review@example.com'})}));
 await page.route('**/api/auth/session',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({user:{id:'ui-fixture',email:'review@example.com'}})}));
 try{
  for(const width of [1440,390,320])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
   await page.goto('http://127.0.0.1:8787/account');await page.evaluate(()=>localStorage.removeItem('clipverti-appearance'));await page.reload();
   await page.getByRole('button',{name:'Delete account',exact:true}).click();const dialog=page.getByRole('alertdialog');await dialog.waitFor();
   const style=await dialog.getByRole('heading',{name:'Delete your account?',exact:true}).evaluate(e=>({size:getComputedStyle(e).fontSize,weight:getComputedStyle(e).fontWeight}));
   if(style.size!=='24px'||style.weight!=='600')throw Error('Title token overridden');
   await dialog.getByLabel('Type DELETE to confirm',{exact:true}).fill('DELETE');
   const action=dialog.getByRole('button',{name:'Delete account',exact:true});await action.scrollIntoViewIfNeeded();
   const dimensions=await action.boundingBox();if(dimensions.height<48)throw Error('Small touch target');
   await page.screenshot({path:`/media/dlaminimongi/Storage/devs/clipverti/docs/task-2.8/browser/confirm-${width}-${theme}.png`,fullPage:true});
   results.push({width,theme,titleToken:style,minimumTarget:dimensions.height});
  }
  const short=[];
  for(const theme of ['light','dark']){
   await page.setViewportSize({width:320,height:568});await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});await page.goto('http://127.0.0.1:8787/account');
   await page.getByRole('button',{name:'Delete account',exact:true}).click();const dialog=page.getByRole('alertdialog');await dialog.waitFor();
   const bounds=await dialog.boundingBox();if(bounds.x<0||bounds.y<0||bounds.x+bounds.width>321||bounds.y+bounds.height>569)throw Error('Short phone dialog outside viewport');
   await dialog.getByLabel('Type DELETE to confirm',{exact:true}).fill('DELETE');await dialog.getByRole('button',{name:'Delete account',exact:true}).scrollIntoViewIfNeeded();
   short.push({theme,boundedAndScrollable:true});
  }
  await page.goto('http://127.0.0.1:8787/login');await page.getByRole('link',{name:'Account settings',exact:true}).click();await page.getByRole('heading',{name:'Account settings',exact:true}).waitFor();
  return {results,shortPhone:short,signedInSettingsLink:true,backend:'mocked; no deletions'};
 }finally{await page.unrouteAll({behavior:'wait'});}
}
