// Local-only worker integration fixture; no production APIs or account service.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const publicRoot=fileURLToPath(new URL('../../../apps/web/public/',import.meta.url));
const types={'.js':'application/javascript','.html':'text/html','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url??'/', 'http://127.0.0.1:8790');
  const send=(type,body,control='no-store')=>{res.setHeader('Content-Type',type);res.setHeader('Cache-Control',control);res.end(body);};
  if(url.pathname==='/account'||url.pathname==='/'||url.pathname==='/login'){
   send('text/html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>Local worker document fixture</title></head><body><h1>Private document fixture</h1><p>fixture-only-user-a</p><script>window.pwaFixtureRegistration=navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'});</script></body></html>`,'private,no-store');return;
  }
  if(url.pathname==='/api/private-probe'){send('application/json',JSON.stringify({private:'fixture-only-user-a'}),'private,no-store');return;}
  if(url.pathname==='/test-media/signed.mp4'){send('video/mp4','fixture media','private,no-store');return;}
  if(url.pathname==='/_next/static/pwa-public-probe.js'){send('application/javascript','const carriedCredentials='+Boolean(req.headers.cookie||req.headers.authorization)+';','public,max-age=3600');return;}
  if(url.pathname==='/_next/static/pwa-private-probe.js'){send('application/javascript',"const privateFixture='never cache';",'private,no-store');return;}
  if(url.pathname==='/_pwa-test-update.js'){send('application/javascript',(await readFile(path.join(publicRoot,'sw.js'),'utf8'))+'\n// isolated lifecycle fixture\n');return;}
  if(url.pathname==='/offline.html'){res.statusCode=307;res.setHeader('Location','/offline');res.end();return;}
  if(url.pathname==='/offline'){send('text/html',await readFile(path.join(publicRoot,'offline.html')),'public,max-age=0,must-revalidate');return;}
  const file=path.resolve(publicRoot,'.'+decodeURIComponent(url.pathname));
  if(!file.startsWith(publicRoot)||!types[path.extname(file)]){res.statusCode=404;res.end();return;}
  if(url.pathname==='/sw.js')res.setHeader('Service-Worker-Allowed','/');
  send(types[path.extname(file)],await readFile(file),'public,max-age=0,must-revalidate');
 }catch{res.statusCode=404;res.end();}
});
server.listen(8790,'127.0.0.1',()=>console.log('Worker fixture ready: http://127.0.0.1:8790'));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
