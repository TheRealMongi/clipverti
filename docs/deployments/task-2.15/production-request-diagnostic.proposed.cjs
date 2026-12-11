// Prepared once-only diagnostic; all non-GETs remain blocked, no bodies recorded.
async page => {
 const c=await page.context().browser().newContext({viewport:{width:390,height:900},colorScheme:'dark',reducedMotion:'reduce'});
 const blocked=[],errors=[];
 try{
  await c.route('**/*',route=>{
   const r=route.request();if(r.method()!=='GET'){
    const u=new URL(r.url());blocked.push({method:r.method(),origin:u.origin,path:u.pathname,resourceType:r.resourceType(),navigation:r.isNavigationRequest()});
    return route.abort();
   }return route.continue();
  });
  const p=await c.newPage();await p.bringToFront();p.on('pageerror',e=>errors.push(e.message));
  await p.goto('https://app.clipverti.com/login');
  const appearance=p.getByRole('button',{name:'Appearance: System',exact:true});await appearance.waitFor({timeout:45000});
  await p.getByRole('button',{name:'Continue with Google',exact:true}).waitFor();
  await appearance.focus();await p.keyboard.press('Enter');await p.getByRole('menu').waitFor();
  await p.keyboard.press('Escape');
  await p.waitForTimeout(3000);
  return{blocked,errors,formsSubmitted:0,scope:'One dark phone diagnostic, no request bodies/cookies/query strings captured; no non-GET allowed and no app code/configuration change.'};
 }finally{await c.close();}
}
