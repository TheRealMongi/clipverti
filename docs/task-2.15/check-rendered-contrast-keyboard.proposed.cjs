async page => {
 const results=[],errors=[];let mutations=0;
 const measure=async p=>p.evaluate(()=>{
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});ctx.canvas.width=ctx.canvas.height=1;
  const rgba=color=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=color;ctx.fillRect(0,0,1,1);const d=ctx.getImageData(0,0,1,1).data;return[d[0]/255,d[1]/255,d[2]/255,d[3]/255];};
  const over=(a,b)=>[a[0]*a[3]+b[0]*(1-a[3]),a[1]*a[3]+b[1]*(1-a[3]),a[2]*a[3]+b[2]*(1-a[3]),1];
  const background=e=>{const chain=[];for(let x=e;x;x=x.parentElement)chain.unshift(x);return chain.reduce((b,x)=>over(rgba(getComputedStyle(x).backgroundColor),b),[1,1,1,1]);};
  const lum=c=>{const a=c.slice(0,3).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);return a[0]*.2126+a[1]*.7152+a[2]*.0722;};
  const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
  const excluded=e=>!!e.closest('[aria-hidden=true],.sr-only,:disabled,[aria-disabled=true]');
  const text=[];const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  let node;while(node=walker.nextNode()){
   const e=node.parentElement;if(!e||!node.textContent.trim()||excluded(e)||['SCRIPT','STYLE','NOSCRIPT'].includes(e.tagName))continue;
   const range=document.createRange();range.selectNodeContents(node);const r=range.getBoundingClientRect();
   if(r.width<=1||r.height<=1||r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth)continue;
   const s=getComputedStyle(e);if(s.visibility!=='visible'||s.display==='none')continue;
   const bg=background(e),fg=rgba(s.color);let opacity=1;for(let x=e;x;x=x.parentElement)opacity*=Number(getComputedStyle(x).opacity);fg[3]*=opacity;
   const minimum=parseFloat(s.fontSize)>=24||(parseFloat(s.fontSize)>=18.6667&&Number(s.fontWeight)>=700)?3:4.5;
   const value=ratio(over(fg,bg),bg);text.push({text:node.textContent.trim().slice(0,120),color:s.color,fontSize:s.fontSize,background:bg.slice(0,3),ratio:value,minimum,passed:value>=minimum});
  }
  for(const e of document.querySelectorAll('input[placeholder]')){
   const r=e.getBoundingClientRect();if(!e.checkVisibility()||excluded(e)||r.top>=innerHeight||r.bottom<=0||e.value)continue;
   const s=getComputedStyle(e,'::placeholder'),bg=background(e),fg=rgba(s.color);fg[3]*=Number(s.opacity);
   const value=ratio(over(fg,bg),bg);text.push({text:'placeholder: '+e.placeholder,color:s.color,ratio:value,minimum:4.5,passed:value>=4.5});
  }
  const focus=document.activeElement;let outline=null;
  if(focus?.matches(':focus-visible')){const s=getComputedStyle(focus),bg=background(focus.parentElement),fg=rgba(s.outlineColor);outline={style:s.outlineStyle,width:s.outlineWidth,alpha:fg[3],ratio:ratio(over(fg,bg),bg),passed:s.outlineStyle==='solid'&&parseFloat(s.outlineWidth)>=2&&fg[3]===1&&ratio(over(fg,bg),bg)>=3};}
  return{text,outline,failures:text.filter(t=>!t.passed),limits:'Computed text colors composited over ancestor background fills; no image/backdrop/pixel or physical-screen-reader certification.'};
 });
 for(const width of [1440,390])for(const theme of ['light','dark'])for(const screen of ['shell','login','account']){
  const c=await page.context().browser().newContext({viewport:{width,height:1000},colorScheme:theme,reducedMotion:'reduce'});
  try{
   await c.route('**/api/**',route=>{if(route.request().method()!=='GET'){mutations++;return route.abort();}return route.fulfill({status:new URL(route.request().url()).pathname==='/api/account'?200:401,contentType:'application/json',body:JSON.stringify(new URL(route.request().url()).pathname==='/api/account'?{state:'active',email:'local-review@example.invalid'}:{error:'Local mock'})});});
   const p=await c.newPage();await p.bringToFront();p.on('pageerror',e=>errors.push(e.message));
   await p.goto(screen==='shell'?'http://127.0.0.1:8788/?view=account':'http://127.0.0.1:8787/'+screen);
   if(screen==='shell')await p.locator('[data-fixture-ready=true]').waitFor({state:'attached',timeout:45000});
   else if(screen==='account')await p.getByRole('button',{name:'How to install',exact:true}).waitFor({timeout:45000});
   else await p.locator('#login-email').waitFor({timeout:45000});
   await p.evaluate(()=>document.fonts.ready);
   const target=screen==='shell'?p.getByRole('button',{name:'Appearance: System',exact:true}):p.getByRole('button',{name:'Appearance: System',exact:true});
   await target.focus();await target.evaluate(async e=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{})));});
   const base=await measure(p);
   // Menu rows use another semantic surface and keyboard focus state.
   await p.keyboard.press('Enter');await p.getByRole('menu').waitFor();await p.waitForFunction(()=>document.activeElement?.closest('[role=menu]'));
   await p.getByRole('menu').evaluate(async e=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{})));});
   const menu=await measure(p);await p.keyboard.press('Escape');
   const targets=await p.locator('button,a,input').evaluateAll(es=>es.filter(e=>e.checkVisibility()&&!e.closest('[aria-hidden=true],.sr-only')&&!e.disabled).map(e=>{const r=e.getBoundingClientRect();return{text:e.getAttribute('aria-label')||e.textContent.trim()||e.getAttribute('placeholder'),width:r.width,height:r.height};}).filter(e=>e.width>0&&e.height>0));
   let deletion=null;
   if(screen==='account'){
    await p.getByRole('button',{name:'Delete account',exact:true}).focus();await p.keyboard.press('Enter');const d=p.getByRole('alertdialog');await d.waitFor();
    await p.waitForFunction(()=>document.activeElement?.textContent==='Cancel');
    await d.evaluate(async e=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{})));});
    deletion=await measure(p);await p.keyboard.press('Escape');
   }
   const passed=base.failures.length===0&&menu.failures.length===0&&base.outline?.passed&&menu.outline?.passed&&(!deletion||(deletion.failures.length===0&&deletion.outline?.passed));
   results.push({width,theme,screen,passed,base,menu,deletion,targets});
  }finally{await c.close();}
 }
 return{passed:results.every(r=>r.passed)&&errors.length===0&&mutations===0,results,errors,mutations};
}
