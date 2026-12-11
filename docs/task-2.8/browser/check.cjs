async(page)=>{
 await page.unrouteAll({behavior:'wait'});
 const errors=[],results=[];let state='active',calls=0,allowComplete=false,failGet=false;
 const onError=e=>errors.push(e.message);page.on('pageerror',onError);
 await page.route('**/api/account',async route=>{
  let status=200,body={};
  if(route.request().method()==='DELETE'){
   if(route.request().postDataJSON().confirmation!=='DELETE')throw Error('Missing explicit confirmation');
   calls++;
   if(allowComplete){state='complete';body={state,retryable:false};}
   else{state='deleting';status=202;body={state,retryable:calls>1};}
  }else if(failGet){status=503;body={error:'unavailable'};}
  else if(state==='unauthorized'){status=401;body={error:'sign-in required'};}
  else body=state==='active'?{state,email:'review@example.com'}:{state,retryable:false};
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 try{
 for(const width of [1440,390,320])for(const theme of ['light','dark']){
  state='active';calls=0;allowComplete=false;failGet=false;
  await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
  await page.goto('http://127.0.0.1:8787/account');await page.evaluate(()=>localStorage.removeItem('clipverti-appearance'));await page.reload();
  const trigger=page.getByRole('button',{name:'Delete account',exact:true});await trigger.waitFor();
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Page overflow');
  await trigger.click();const dialog=page.getByRole('alertdialog');await dialog.waitFor();
  const cancel=dialog.getByRole('button',{name:'Cancel',exact:true}),action=dialog.getByRole('button',{name:'Delete account',exact:true});
  await page.waitForFunction(()=>document.activeElement?.textContent.trim()==='Cancel');
  if(!await action.isDisabled())throw Error('Delete enabled before typed confirmation');
  const box=await action.boundingBox();if(box.height<48)throw Error('Small deletion target');
  for(let i=0;i<7;i++){await page.keyboard.press('Tab');if(!await dialog.evaluate(e=>e.contains(document.activeElement)))throw Error('Focus escaped dialog');}
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});if(calls!==0)throw Error('Cancel sent deletion');
  if(!await trigger.evaluate(e=>e===document.activeElement))throw Error('Focus did not return');
  await trigger.click();await dialog.waitFor();
  const input=dialog.getByLabel('Type DELETE to confirm',{exact:true});await input.fill('WRONG');if(!await action.isDisabled())throw Error('Incorrect confirmation enabled');
  await input.fill('DELETE');if(await action.isDisabled())throw Error('Correct confirmation disabled');
  await action.scrollIntoViewIfNeeded();
  const bounds=await dialog.boundingBox();if(bounds.x<0||bounds.x+bounds.width>width+1)throw Error('Dialog overflow');
  await page.screenshot({path:`/media/dlaminimongi/Storage/devs/clipverti/docs/task-2.8/browser/confirm-${width}-${theme}.png`,fullPage:true});
  await action.click();await page.getByRole('heading',{name:'Deleting your account…',exact:true}).waitFor();
  if(await page.getByRole('heading',{name:'Your account has been deleted.',exact:true}).count())throw Error('Premature success');
  const retry=page.getByRole('button',{name:'Continue deletion',exact:true});await retry.waitFor();
  await page.getByText('Deletion is not finished yet. You can try again, or we will continue in the background.',{exact:true}).waitFor();
  allowComplete=true;await retry.click();await page.getByRole('heading',{name:'Your account has been deleted.',exact:true}).waitFor();
  await page.getByText('Your account and media have been removed. Upload-rights confirmations are kept separately.',{exact:true}).waitFor();
  if(calls!==3)throw Error('Unexpected request count');
  results.push({width,theme,cancelInitialFocus:true,focusTrap:true,escapeAndFocusReturn:true,typedConfirmation:true,minimumTarget:box.height,overflow:false,noPrematureSuccess:true,retryThenCompletion:true});
 }
 state='unauthorized';await page.reload();await page.getByText('Sign in to manage your account.',{exact:true}).waitFor();if(await page.getByRole('button',{name:'Delete account',exact:true}).count())throw Error('Unauthenticated delete shown');
 failGet=true;await page.reload();await page.getByText('We could not finish this account request. Please try again shortly.',{exact:true}).waitFor();await page.getByRole('button',{name:'Try again',exact:true}).waitFor();
 if(errors.length)throw Error(JSON.stringify(errors));
 return {results,unauthorized:true,serviceFailure:true,pageErrors:errors,backend:'mocked; zero real account/media deletions'};
 }finally{await page.unrouteAll({behavior:'wait'});page.off('pageerror',onError);}
}
