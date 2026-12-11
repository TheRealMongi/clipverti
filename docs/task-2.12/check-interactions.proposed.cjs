async page => {
  const ensure=(ok,message,detail)=>{if(!ok)throw new Error(message+': '+JSON.stringify(detail));};
  const results=[];
  let stage='initialization';
  for(const theme of ['light','dark'])for(const [name,width,height] of [['desktop',1440,1000],['phone',390,844]]){
    const context=await page.context().browser().newContext({viewport:{width,height},colorScheme:theme});
    const p=await context.newPage(),errors=[],requests=[];
    p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8788/')&&!r.url().startsWith('data:'))requests.push(r.url());});
    const mobile=width<1024,trigger=()=>p.getByRole('button',{name:mobile?'Appearance':'Account',exact:true});
    const open=async()=>{stage='open menu';await trigger().focus();await p.keyboard.press('Enter');await p.getByRole('menu').waitFor();await p.waitForFunction(()=>document.activeElement?.closest('[role=menu]'));await p.getByRole('menu').evaluate(async e=>{await Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{})));});};
    const focusNamed=async label=>{await p.waitForFunction(label=>document.activeElement?.textContent.trim()===label,label);};
    try{
      stage='load '+name+' '+theme;await p.goto('http://127.0.0.1:8788/?view=account&long-email=1');
      await p.waitForSelector('[data-fixture-ready=true]',{state:'attached',timeout:30000});
      await p.evaluate(()=>document.fonts.ready);
      stage='skip link';await p.keyboard.press('Tab');
      ensure(await p.locator('.shell-skip').evaluate(e=>e===document.activeElement),'skip link not first',name);
      await p.keyboard.press('Enter');await p.waitForFunction(()=>document.activeElement?.id==='workspace-content');
      await open();
      const menu=await p.getByRole('menu').evaluate(e=>{const r=e.getBoundingClientRect();return{x:r.x,right:r.right,width:r.width,items:[...e.querySelectorAll('[role^=menuitem]')].map(i=>({text:i.textContent.trim(),height:i.getBoundingClientRect().height}))};});
      ensure(menu.x>=15.9&&menu.right<=width-15.9,'menu outside gutter',menu);
      ensure(menu.items.every(i=>i.height>=(mobile?48:44)),'menu targets',menu);
      await p.screenshot({path:`docs/task-2.12/account-menu-${name}-${theme}.png`});
      await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('[role=menu]'));
      ensure(await trigger().evaluate(e=>e===document.activeElement),'Escape focus return',name);
      const choice=theme==='light'?'Dark':'Light';
      await open();stage='choose '+choice;await p.keyboard.press('Home');
      const order=mobile?['Light','Dark','System']:['Your account','Light','Dark','System','Sign out'];
      await focusNamed(order[0]);
      for(let i=0;i<order.indexOf(choice);i++){await p.keyboard.press('ArrowDown');await focusNamed(order[i+1]);}
      await focusNamed(choice);await p.keyboard.press('Enter');
      await p.waitForFunction(dark=>document.documentElement.classList.contains('dark')===dark,choice==='Dark');
      stage='reload persisted choice';await p.reload();await p.waitForSelector('[data-fixture-ready=true]',{state:'attached',timeout:30000});
      ensure(await p.evaluate(()=>localStorage.getItem('clipverti-appearance'))===choice.toLowerCase(),'theme not persisted',choice);
      await open();stage='choose System';await p.keyboard.press('End');await focusNamed(mobile?'System':'Sign out');if(!mobile){await p.keyboard.press('ArrowUp');await focusNamed('System');}await p.keyboard.press('Enter');
      stage='follow device setting';await p.emulateMedia({colorScheme:theme==='dark'?'light':'dark'});
      await p.waitForFunction(dark=>document.documentElement.classList.contains('dark')===dark,theme!=='dark');
      await p.emulateMedia({colorScheme:theme});
      await p.waitForFunction(dark=>document.documentElement.classList.contains('dark')===dark,theme==='dark');
      stage='resize content';const field=p.getByLabel('Local draft title');await field.fill('Preserved draft');
      await p.setViewportSize({width:mobile?1440:390,height:mobile?1000:844});
      ensure(await field.inputValue()==='Preserved draft'&&await p.locator('main').count()===1,'resize lost content',name);
      await p.setViewportSize({width,height});
      // Both chromes exist in DOM; only one is exposed. Check all balance states.
      const balance=p.locator(mobile?'.shell-mobile-inner .shell-balance':'.shell-header-end .shell-balance');
      stage='balance states';for(const state of [{status:'loading'},{status:'unavailable'},{status:'ready',credits:0},{status:'ready',credits:1},{status:'ready',credits:60}]){
        await p.evaluate(balance=>window.dispatchEvent(new CustomEvent('fixture-configure',{detail:{balance}})),state);
        await p.waitForFunction(({mobile,status})=>document.querySelector(mobile?'.shell-mobile-inner .shell-balance':'.shell-header-end .shell-balance').dataset.balanceState===status,{mobile,status:state.status});
        if(state.status==='loading')ensure(await balance.getAttribute('aria-busy')==='true','loading semantics',state);
        else if(state.status==='unavailable')ensure((await balance.innerText()).trim()==='Credits'&&await balance.getAttribute('aria-label')==='Credits balance unavailable','unavailable balance',await balance.innerText());
        else ensure((await balance.innerText()).trim()===`${state.credits} ${state.credits===1?'credit':'credits'}`,'ready balance',state);
      }
      // Sign out is supplied by the fixture, never a real session request.
      stage='signout busy';if(mobile)await p.getByRole('button',{name:'Sign out',exact:true}).click();
      else{await open();await p.keyboard.press('End');await focusNamed('Sign out');await p.keyboard.press('Enter');}
      await p.waitForFunction(()=>document.documentElement.dataset.signoutCalls==='1');
      ensure(await p.getByRole('button',{name:'Signing out…',exact:true}).isDisabled(),'sign-out busy guard',name);
      await p.locator('.shell-sign-out').evaluate(e=>{e.click();e.click();});
      ensure(await p.evaluate(()=>document.documentElement.dataset.signoutCalls)==='1','duplicate signout',name);
      await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fixture-settle-signout',{detail:false})));
      await p.getByRole('alert').waitFor();
      ensure((await p.getByRole('alert').innerText()).includes("We couldn't sign you out. Please try again."),'no useful signout error',name);
      stage='signout retry';await p.getByRole('button',{name:'Try again',exact:true}).click();
      await p.waitForFunction(()=>document.documentElement.dataset.signoutCalls==='2');
      await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fixture-settle-signout',{detail:true})));
      await p.getByText('Signed out (local fixture)',{exact:true}).waitFor();
      ensure(!errors.length&&!requests.length,'runtime/network error',{errors,requests});
      results.push({name,theme,passed:true,skip:true,menu,escapeReturn:true,themePersistence:true,deviceTheme:true,singleBodyOnResize:true,balanceStates:5,signout:{attempts:2,duplicateBlocked:true,errorAndRetry:true},externalRequests:requests});
    }catch(error){await p.screenshot({path:`docs/task-2.12/interaction-failure-${name}-${theme}.png`}).catch(()=>{});return {passed:false,stage,error:String(error),completed:results,observed:await p.evaluate(()=>({focus:document.activeElement?.outerHTML,menu:[...document.querySelectorAll('[role^=menuitem]')].map(e=>e.textContent.trim()),appearance:document.documentElement.className,body:document.body.innerText.slice(-1600)})).catch(()=>null)};}finally{await context.close();}
  }
  return{passed:true,variants:results};
}
