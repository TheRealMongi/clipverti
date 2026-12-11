async page => {
 const context=await page.context().browser().newContext({viewport:{width:1200,height:900}}),p=await context.newPage();
 try{
  await p.goto('file:///media/dlaminimongi/Storage/devs/clipverti/docs/task-2.13/clipverti-maskable.svg');
  return await p.evaluate(()=>{
   const root=document.documentElement,group=document.querySelector('g'),bounds=group.getBBox();
   const transform=root.getCTM().inverse().multiply(group.getCTM());
   const corners=[[bounds.x,bounds.y],[bounds.x+bounds.width,bounds.y],[bounds.x,bounds.y+bounds.height],[bounds.x+bounds.width,bounds.y+bounds.height]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(transform));
   const maxRadius=Math.max(...corners.map(point=>Math.hypot(point.x-64,point.y-64)));
   return{coordinateSystem:'root SVG viewBox',foregroundConservativeBoundingRadius:maxRadius,guaranteedRadius:51.2,passed:maxRadius<51.2};
  });
 }finally{await context.close();}
}
