async page => {
  const results=[];
  const ensure=(ok,message,detail)=>{if(!ok)throw new Error(message+': '+JSON.stringify(detail));};
  const sizes=[['desktop',1440,1000],['breakpoint-desktop',1024,900],['breakpoint-mobile',1023,900],['tablet',768,1024],['phone',390,844],['narrow',320,740],['landscape',844,390]];
  for(const theme of ['light','dark'])for(const [name,width,height] of sizes){
    const context=await page.context().browser().newContext({viewport:{width,height},colorScheme:theme});
    const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
    try{
      await p.goto('http://127.0.0.1:8788');
      await p.waitForSelector('[data-fixture-ready=true]',{state:'attached',timeout:30000});
      await p.evaluate(()=>document.fonts.ready);
      await p.waitForFunction(()=>Number.parseFloat(document.querySelector('.responsive-shell').style.getPropertyValue('--shell-action-height'))===document.querySelector('.shell-context-actions').getBoundingClientRect().height);
      const layout=await p.evaluate(()=>{
        const mobile=innerWidth<1024;
        const visible=e=>getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0;
        const rect=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right}};
        const nav=document.querySelector(mobile?'.shell-mobile-tabs':'.shell-desktop-nav');
        const targets=[...document.querySelectorAll(mobile?'.shell-mobile-tabs a':'.shell-desktop-inner a,.shell-avatar')].filter(visible).map(e=>({label:e.getAttribute('aria-label')||e.textContent.trim(),...rect(e)}));
        const main=document.querySelector('main'),actions=document.querySelector('.shell-context-actions');
        return{mobile,width:innerWidth,scrollWidth:document.documentElement.scrollWidth,mainCount:document.querySelectorAll('main').length,fieldCount:document.querySelectorAll('#fixture-title').length,dark:document.documentElement.classList.contains('dark'),nav:rect(nav),actions:rect(actions),paddingBottom:parseFloat(getComputedStyle(main).paddingBottom),active:[...nav.querySelectorAll('[aria-current=page]')].map(e=>e.textContent.trim()),targets,brandLoaded:document.querySelector(mobile?'.shell-mobile-inner img':'.shell-desktop-inner img').naturalWidth>0};
      });
      ensure(layout.scrollWidth<=width,'horizontal overflow',layout);
      ensure(layout.mainCount===1&&layout.fieldCount===1,'duplicated body',layout);
      ensure(layout.dark===(theme==='dark'),'theme mismatch',layout);
      ensure(layout.brandLoaded,'missing brand SVG',layout);
      ensure(layout.targets.every(x=>x.height>=(layout.mobile?48:44)&&x.width>=44),'small target',layout.targets);
      ensure(layout.active.length===1&&layout.active[0]===(layout.mobile?'New':'New project'),'active route',layout.active);
      if(layout.mobile)ensure(layout.nav.y-layout.actions.bottom>=7.9,'actions overlap navigation',layout);
      await p.locator('.fixture-last').evaluate(e=>e.scrollIntoView({block:'end'}));
      await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
      const end=await p.evaluate(()=>({last:document.querySelector('.fixture-last').getBoundingClientRect().bottom,action:document.querySelector('.shell-context-actions').getBoundingClientRect().top}));
      ensure(end.last<=end.action-8,'last content hidden',end);
      await p.evaluate(()=>scrollTo(0,0));
      await p.screenshot({path:`docs/task-2.12/shell-${name}-${theme}.png`});
      ensure(!errors.length,'runtime error',errors);
      results.push({name,theme,width,height,passed:true,layout,end});
    }finally{await context.close();}
  }
  return {passed:true,variants:results};
}
