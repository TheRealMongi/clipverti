async (page) => {
 const results=[]; const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 let signedIn=false; let mode='ok'; let verifyCalls=0; let requestCalls=0; const submittedCodes=[];
 await page.route('**/api/auth/**',async route=>{
  const action=new URL(route.request().url()).pathname.split('/').pop();
  let status=200,body={};const headers={'content-type':'application/json','cache-control':'no-store'};
  if(action==='session'){status=signedIn?200:401;body={user:signedIn?{id:'test-user',email:'review@example.com'}:null};}
  if(action==='request'){
   requestCalls++;
   if(mode==='rate'){status=429;headers['retry-after']='2';body={error:'rate'};}
   else if(mode==='failure'){status=503;body={error:'unavailable'};}
   else body={challenge:'a'.repeat(64),message:'Check your email'};
  }
  if(action==='verify'){
   verifyCalls++;submittedCodes.push(route.request().postDataJSON().code);
   if(route.request().postDataJSON().code!=='123456'){status=400;body={error:'invalid'};}
   else{signedIn=true;body={ok:true};}
  }
  if(action==='logout'){signedIn=false;body={ok:true};}
  await route.fulfill({status,headers,body:JSON.stringify(body)});
 });
 for(const width of [1440,390,320])for(const theme of ['light','dark']){
  signedIn=false;mode='ok';await page.setViewportSize({width,height:900});
  await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
  await page.goto('http://127.0.0.1:8787/login');
  await page.evaluate(()=>localStorage.removeItem('clipverti-appearance'));await page.reload();
  await page.getByRole('heading',{name:'Welcome to Clipverti',exact:true}).waitFor();
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  if(overflow)throw Error(`Overflow ${width}/${theme}`);
  const dark=await page.locator('html').evaluate(e=>e.classList.contains('dark'));
  if(dark!==(theme==='dark'))throw Error('System theme mismatch');
  const email=page.getByLabel('Email address',{exact:true});await email.fill('review@example.com');
  await page.getByRole('button',{name:'Email me a sign-in code',exact:true}).click();
  const code=page.getByLabel('Sign-in code',{exact:true});await code.waitFor();
  await page.waitForFunction(()=>document.activeElement?.id==='login-code');
  const before=verifyCalls;await code.fill('123');
  if(!await page.getByRole('button',{name:'Continue',exact:true}).isDisabled())throw Error('Incomplete code enabled');
  if(verifyCalls!==before)throw Error('Auto submitted');
  await code.fill('111111');await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByText('That code is incorrect or has expired. Please try again or request a new code.',{exact:true}).waitFor();
  await page.screenshot({path:`/media/dlaminimongi/Storage/devs/clipverti/docs/task-2.5/browser/code-${width}-${theme}.png`,fullPage:true});
  await code.press('ControlOrMeta+A');await code.press('Backspace');await code.pressSequentially('123456');await page.waitForFunction(()=>document.querySelector('#login-code')?.value==='123456');await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByRole('heading',{name:'You’re signed in.',exact:true}).waitFor();if(submittedCodes.at(-1)!=='123456')throw Error('Submitted code did not match displayed valid code');
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await page.getByRole('heading',{name:'Welcome to Clipverti',exact:true}).waitFor();
  results.push({width,theme,overflow:false,codeFocus:true,incompleteBlocked:true,explicitSubmit:true,invalidCode:true,sessionAndLogout:true});
 }
 mode='rate';await page.goto('http://127.0.0.1:8787/login');
 await page.getByLabel('Email address',{exact:true}).fill('review@example.com');
 await page.getByRole('button',{name:'Email me a sign-in code',exact:true}).click();
 await page.getByText('Please wait 2 seconds before trying again.',{exact:true}).waitFor();
 if(!await page.getByRole('button',{name:'Email me a sign-in code',exact:true}).isDisabled())throw Error('Rate response not enforced');
 await page.getByRole('button',{name:'Email me a sign-in code',exact:true}).waitFor({state:'visible'});
 mode='failure';await page.waitForTimeout(2200);
 await page.getByRole('button',{name:'Email me a sign-in code',exact:true}).click();
 await page.getByText('Sign-in is unavailable right now. Please try again shortly.',{exact:true}).waitFor();
 if(errors.length)throw Error(JSON.stringify(errors));
 return {submittedCodes,results,rateLimit:true,providerError:true,pageErrors:errors,requestCalls,verifyCalls,backendResponses:'mocked; zero real emails'};
}
