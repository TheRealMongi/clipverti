async page => {
 const results=[],browser=page.context().browser(),base='file:///media/dlaminimongi/Storage/devs/clipverti/docs/task-2.13/';
 const ensure=(ok,message,data)=>{if(!ok)throw Error(message+': '+JSON.stringify(data));};
 for(const theme of ['light','dark'])for(const [device,width,height] of [['desktop',1440,1000],['mobile',390,900]]){
  const context=await browser.newContext({viewport:{width,height}}),p=await context.newPage();
  try{for(const mode of ['offer','instructions','offline','error','update']){
   await p.goto(base+'install-preview.html?theme='+theme+'&mode='+mode);await p.evaluate(()=>document.fonts.ready);
   const measures=await p.evaluate(()=>({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,fontLoaded:document.fonts.check('16px Inter'),buttons:[...document.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width>0).map(e=>({label:e.textContent.trim()||e.getAttribute('aria-label'),height:e.getBoundingClientRect().height})),guide:(()=>{const e=document.querySelector('.guide'),r=e.getBoundingClientRect();return{visible:r.width>0,x:r.x,y:r.y,right:r.right,bottom:r.bottom}})()}));
   ensure(measures.scrollWidth<=width&&measures.fontLoaded,'Design overflow/font',{theme,device,mode,measures});ensure(measures.buttons.every(b=>b.height>=44),'Design target',{theme,device,mode,measures});
   if(mode==='instructions')ensure(measures.guide.x>=0&&measures.guide.y>=0&&measures.guide.right<=width&&measures.guide.bottom<=height,'Guide outside viewport',measures);
   await p.screenshot({path:`docs/task-2.13/${mode}-${device}-${theme}.png`});results.push({theme,device,mode,passed:true,...measures});
  }
  if(device==='mobile')for(const mode of ['offer','instructions']){await p.goto(base+'install-preview.html?theme='+theme+'&mode='+mode+'&platform=android');await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:`docs/task-2.13/${mode}-android-${theme}.png`});ensure(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Android design overflow',theme);results.push({theme,device:'android',mode,passed:true});}
  }finally{await context.close();}
 }
 const context=await browser.newContext({viewport:{width:1200,height:900}}),p=await context.newPage();
 try{await p.goto(base+'icon-preview.html');await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:'docs/task-2.13/icon-board.png',fullPage:true});
 for(const width of [320,768,1024])for(const mode of ['offer','instructions','offline','error','update']){await p.setViewportSize({width,height:740});await p.goto(base+'install-preview.html?theme=dark&mode='+mode);ensure(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Narrow design overflow',{width,mode});}
 }finally{await context.close();}
 return{designOnly:true,applicationCodeChanged:false,passed:true,variants:results,narrowWidthsChecked:[320,768,1024],iconBoardRendered:true};
}
