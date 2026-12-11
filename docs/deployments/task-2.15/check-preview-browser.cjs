async page => {
 const base='https://clipverti-web-preview.sandiledlmn.workers.dev';
 const results=[],errors=[];let mutations=0;
 for(const width of [1440,390])for(const theme of ['light','dark']){
  const c=await page.context().browser().newContext({viewport:{width,height:900},colorScheme:theme,reducedMotion:'reduce'});
  try{
   await c.route('**/*',route=>{if(route.request().method()!=='GET'){mutations++;return route.abort();}return route.continue();});
   const p=await c.newPage();await p.bringToFront();p.on('pageerror',e=>errors.push(e.message));
   await p.goto(base+'/login');const appearance=p.getByRole('button',{name:'Appearance: System',exact:true});await appearance.waitFor({timeout:45000});
   await p.getByRole('button',{name:'Continue with Google',exact:true}).waitFor();
   await p.waitForFunction(dark=>document.documentElement.classList.contains('dark')===dark,theme==='dark');
   await appearance.focus();await p.keyboard.press('Enter');await p.getByRole('menu').waitFor();await p.waitForFunction(()=>document.activeElement?.closest('[role=menu]'));
   await p.keyboard.press('Escape');const focusReturned=await appearance.evaluate(e=>document.activeElement===e);
   const state=await p.evaluate(()=>({lang:document.documentElement.lang,overflow:document.documentElement.scrollWidth>innerWidth,manifest:document.querySelector('link[rel=manifest]')?.getAttribute('href'),theme:document.documentElement.classList.contains('dark')?'dark':'light',emailLabel:document.querySelector('#login-email')?.labels?.[0]?.textContent}));
   await p.screenshot({path:'docs/deployments/task-2.15/preview-'+width+'-'+theme+'.png'});
   const passed=focusReturned&&state.lang==='en'&&!state.overflow&&state.manifest==='/manifest.webmanifest'&&state.theme===theme&&state.emailLabel==='Email address';
   results.push({width,theme,passed,focusReturned,...state});
  }finally{await c.close();}
 }
 return{base,passed:results.every(r=>r.passed)&&!errors.length&&mutations===0,results,errors,mutations,scope:'Isolated unauthenticated hosted smoke check; no form submission/account mutation/OS installation.'};
}
