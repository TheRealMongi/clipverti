async page => {
 const origin='http://127.0.0.1:8787',browser=page.context().browser(),results=[];let stage='start';
 const ensure=(ok,message,data)=>{if(!ok)throw Error(message+': '+JSON.stringify(data));};
 for(const theme of ['light','dark'])for(const [name,width,height] of [['desktop',1440,1000],['phone',390,900],['narrow',320,800]]){
  const context=await browser.newContext({viewport:{width,height},colorScheme:theme});const p=await context.newPage(),mutations=[],errors=[];
  p.on('pageerror',error=>errors.push(error.message));
  await context.route('**/api/**',route=>{if(route.request().method()!=='GET')mutations.push(route.request().method()+' '+route.request().url());return route.fulfill({status:route.request().url().endsWith('/api/account')?200:401,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:route.request().url().endsWith('/api/account')?JSON.stringify({state:'active',email:'you@example.com'}):'{}'});});
  try{
   stage='native account '+name+' '+theme;await p.goto(origin+'/account');await p.getByText('you@example.com',{exact:true}).waitFor();await p.locator('.pwa-install-card').waitFor();await p.evaluate(()=>document.fonts.ready);
   const metadata=await p.evaluate(()=>({manifest:document.querySelector('link[rel=manifest]')?.getAttribute('href'),viewport:document.querySelector('meta[name=viewport]')?.content,themeColors:[...document.querySelectorAll('meta[name=theme-color]')].map(e=>e.content),dark:document.documentElement.classList.contains('dark'),overflow:document.documentElement.scrollWidth>innerWidth,actionHeight:document.querySelector('.pwa-action').getBoundingClientRect().height,apple:document.querySelector('link[rel=apple-touch-icon]')?.getAttribute('href')}));
   ensure(metadata.manifest==='/manifest.webmanifest'&&metadata.apple==='/icons/apple-touch-icon.png','missing app metadata',metadata);
   ensure(metadata.viewport.includes('viewport-fit=cover')&&!metadata.viewport.includes('user-scalable=no'),'safe viewport/zoom',metadata);
   ensure(metadata.dark===(theme==='dark')&&!metadata.overflow&&metadata.actionHeight>=48,'native appearance/target/layout',metadata);
   ensure(metadata.themeColors.every(color=>color===(theme==='dark'?'#000':'#f2f2f7')),'browser chrome theme',metadata);
   const response=await p.request.get(origin+'/manifest.webmanifest');const manifest=await response.json();ensure(response.ok()&&/manifest\+json/.test(response.headers()['content-type']),'manifest delivery',response.headers());
   ensure(manifest.name==='Clipverti'&&manifest.short_name==='Clipverti'&&manifest.start_url==='/login'&&manifest.scope==='/'&&manifest.id==='/'&&manifest.display==='standalone','manifest contract',manifest);
   const icons=await p.evaluate(async icons=>Promise.all(icons.map(async icon=>{const response=await fetch(icon.src),blob=await response.blob(),bitmap=await createImageBitmap(blob);const result={src:icon.src,width:bitmap.width,height:bitmap.height,type:blob.type,purpose:icon.purpose};bitmap.close();return result;})),manifest.icons);
   ensure(icons.some(i=>i.width===192&&i.height===192)&&icons.some(i=>i.width===512&&i.height===512&&i.purpose==='maskable')&&icons.every(i=>i.type==='image/png'),'icon exports',icons);
   const worker=await p.request.get(origin+'/sw.js');ensure(worker.ok()&&/javascript/.test(worker.headers()['content-type'])&&/no-cache/.test(worker.headers()['cache-control']),'worker asset headers',worker.headers());
   await p.screenshot({path:`docs/task-2.13/native-account-${name}-${theme}.png`,fullPage:true});
   ensure(!mutations.length&&!errors.length,'native mutation/runtime error',{mutations,errors});
   results.push({name,theme,passed:true,metadata,icons,workerHeaders:worker.headers(),mutations});
  }catch(error){await p.screenshot({path:`docs/task-2.13/native-failure-${name}-${theme}.png`}).catch(()=>{});return{passed:false,stage,error:String(error),completed:results,observed:await p.locator('body').innerText().catch(()=>null)};}finally{await context.close();}
 }
 return{passed:true,variants:results,accountApi:'GET fixture responses only; no real account operations',realOsInstallation:false};
}
