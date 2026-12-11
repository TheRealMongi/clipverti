async (page) => {
 await page.unrouteAll({behavior:'wait'});
 const results=[]; const errors=[]; let user=false, linked=false, mode='failure', starts=0;
 const errorListener=e=>errors.push(e.message);page.on('pageerror',errorListener);
 await page.route('**/api/auth/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  let status=200,body={}; const headers={'content-type':'application/json','cache-control':'no-store'};
  if(path==='/api/auth/session'){status=user?200:401;body={user:user?{id:'fixture-user',email:'review@example.com'}:null};}
  if(path==='/api/auth/google/status')body={linked};
  if(path==='/api/auth/google/start'){
   starts++; const intent=route.request().postDataJSON().intent;
   if(intent!==(user?'link':'signin'))throw Error('Wrong Google intent');
   if(mode==='rate'){status=429;headers['retry-after']='1';}
   else if(mode==='invalid')body={authorizationUrl:'https://attacker.example/'};
   else{status=503;body={error:'unavailable'};}
  }
  if(path==='/api/auth/logout'){user=false;body={ok:true};}
  if(path==='/api/auth/request')body={challenge:'a'.repeat(64)};
  await route.fulfill({status,headers,body:JSON.stringify(body)});
 });
 try {
 for(const width of [1440,390,320])for(const theme of ['light','dark']){
  user=false;linked=false;mode='failure';
  await page.setViewportSize({width,height:900}); await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
  await page.goto('http://127.0.0.1:8787/login');
  await page.evaluate(()=>localStorage.removeItem('clipverti-appearance'));await page.reload();
  const google=page.getByRole('button',{name:'Continue with Google',exact:true});await google.waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const dimensions=await google.boundingBox();if(dimensions.height<48)throw Error('Small Google target');
  const style=await google.evaluate(e=>({font:getComputedStyle(e).fontFamily,color:getComputedStyle(e).color,background:getComputedStyle(e).backgroundColor,border:getComputedStyle(e).borderTopColor}));
  if(!style.font.includes('Google'))throw Error('Provider font absent');
  if(style.background!=='rgb(255, 255, 255)'||style.color!=='rgb(31, 31, 31)'||style.border!=='rgb(116, 119, 117)')throw Error('Provider brand colours overridden');
  if(!await page.evaluate(()=>document.fonts.check('500 14px "Google Sans"')))throw Error('Provider font not loaded');
  await google.hover();
  if(await google.evaluate(e=>getComputedStyle(e).backgroundColor)!=='rgb(255, 255, 255)')throw Error('Provider hover fill overridden');
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Horizontal overflow');
  await google.focus();if(!await google.evaluate(e=>e===document.activeElement))throw Error('Keyboard focus failed');
  await page.screenshot({path:`/media/dlaminimongi/Storage/devs/clipverti/docs/task-2.6/browser/login-${width}-${theme}.png`,fullPage:true});
  await google.click();await page.getByText('Google sign-in is unavailable right now. Please try again or use email.',{exact:true}).waitFor();
  if(await google.isDisabled())throw Error('Provider failure left button disabled');
  await page.getByLabel('Email address',{exact:true}).fill('review@example.com');
  await page.getByRole('button',{name:'Email me a sign-in code',exact:true}).click();
  await page.getByLabel('Sign-in code',{exact:true}).waitFor();
  if(await google.count())throw Error('Google choice on code screen');
  await page.getByRole('button',{name:'Use a different email',exact:true}).click();await google.waitFor();
  user=true;await page.reload();await page.getByRole('button',{name:'Connect Google account',exact:true}).waitFor();
  await page.getByRole('button',{name:'Connect Google account',exact:true}).click();
  await page.getByText('Google sign-in is unavailable right now. Please try again or use email.',{exact:true}).waitFor();
  linked=true;await page.reload();await page.getByText('Google account connected.',{exact:true}).waitFor();
  if(await page.getByRole('button',{name:'Connect Google account',exact:true}).count())throw Error('Linked account still offers connection');
  await page.getByRole('button',{name:'Sign out',exact:true}).click();await google.waitFor();
  results.push({width,theme,googleTarget:dimensions.height,style,entryAndEmail:true,linkAndStatus:true,signout:true,overflow:false});
 }
 for(const [query,message] of [['cancelled','Google sign-in was cancelled. You can try again or use email.'],['link-required','Sign in by email first to connect your Google account.'],['failed','Google sign-in could not be completed. Please try again or use email.']]){
  await page.goto(`http://127.0.0.1:8787/login?google=${query}`);await page.getByText(message,{exact:true}).waitFor();
  if(new URL(page.url()).search)throw Error('Callback status not cleared');
 }
 mode='invalid';await page.goto('http://127.0.0.1:8787/login');await page.getByRole('button',{name:'Continue with Google',exact:true}).click();
 await page.getByText('Google sign-in is unavailable right now. Please try again or use email.',{exact:true}).waitFor();
 if(new URL(page.url()).hostname!=='127.0.0.1')throw Error('Untrusted redirect');
 mode='rate';await page.reload();const google=page.getByRole('button',{name:'Continue with Google',exact:true});await google.click();
 await page.getByText('Please wait 1 seconds before trying again.',{exact:true}).waitFor();if(!await google.isDisabled())throw Error('Rate limit ignored');
 await page.waitForFunction(()=>[...document.querySelectorAll('button')].find(e=>e.textContent.trim()==='Continue with Google')?.disabled===false);
 if(errors.length)throw Error(JSON.stringify(errors));
 return {results,callbackMessages:true,untrustedRedirectBlocked:true,rateLimit:true,starts,pageErrors:errors,backend:'mocked; no external calls or emails'};
 }finally{await page.unrouteAll({behavior:'wait'});page.off('pageerror',errorListener);}
}
