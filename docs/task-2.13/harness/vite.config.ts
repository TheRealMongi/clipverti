import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import tailwind from "../../../apps/web/node_modules/@tailwindcss/postcss/dist/index.mjs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../../", import.meta.url));
export default defineConfig({
  plugins: [{name:"local-pwa-probes",configureServer(server){server.middlewares.use((req,res,next)=>{
    const url=new URL(req.url??"/","http://127.0.0.1:8789");
    if(url.pathname==="/_pwa-test-update.js"){res.setHeader("Content-Type","application/javascript");res.setHeader("Cache-Control","no-store");res.end(readFileSync(root+"apps/web/public/sw.js","utf8")+"\n// isolated lifecycle fixture\n");return;}
    if(url.pathname==="/_next/static/pwa-public-probe.js"){res.setHeader("Content-Type","application/javascript");res.setHeader("Cache-Control","public,max-age=3600");res.end("const carriedCredentials="+Boolean(req.headers.cookie||req.headers.authorization)+";");return;}
    if(url.pathname==="/_next/static/pwa-private-probe.js"){res.setHeader("Content-Type","application/javascript");res.setHeader("Cache-Control","private,no-store");res.end("const privateFixture='never cache';");return;}
    if(url.pathname==="/api/private-probe"){res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","private,no-store");res.end(JSON.stringify({private:"fixture-only-user-a"}));return;}
    next();
  });}}],
  root: fileURLToPath(new URL("./", import.meta.url)),
  publicDir: root + "apps/web/public",
  resolve: { alias: { "@": root + "apps/web/src", react: root + "apps/web/node_modules/react", "react-dom": root + "apps/web/node_modules/react-dom", "react-hook-form": root + "apps/web/node_modules/react-hook-form", "@hookform/resolvers": root + "apps/web/node_modules/@hookform/resolvers", zod: root + "apps/web/node_modules/zod", "lucide-react": root + "apps/web/node_modules/lucide-react", sonner: root + "apps/web/node_modules/sonner" } },
  css: { postcss: { plugins: [tailwind({base:root+"apps/web"})] } },
  esbuild: { jsx: "automatic" },
  server: { host: "127.0.0.1", port: 8789, strictPort: true, fs: { allow: [root] } },
});
