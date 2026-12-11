import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { EN_LANGUAGE, t } from "../src/lib/i18n/en.ts";
import { INITIAL_THEME_SCRIPT } from "../src/lib/theme.ts";

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const css = await readFile(path.join(app, "src/app/tokens.css"), "utf8");
const palette = {};
for (const [theme, selector] of [
  ["light", ":root"],
  ["dark", "\\.dark"],
]) {
  const block = css.match(
    new RegExp(`${selector}\\s*\\{([\\s\\S]*?)\\n\\}`),
  )?.[1];
  const background = block?.match(/--background:\s*(#[\da-f]+);/i)?.[1];
  if (!background) throw new Error(`Missing ${theme} background token`);
  palette[theme] = { background };
}
await mkdir(path.join(app, "src/lib/pwa"), { recursive: true });
await writeFile(
  path.join(app, "src/lib/pwa/palette.json"),
  JSON.stringify(palette, null, 2) + "\n",
);
const escapeHtml = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const offline = `<!doctype html><html lang="${EN_LANGUAGE}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="${palette.light.background}" media="(prefers-color-scheme: light)"><meta name="theme-color" content="${palette.dark.background}" media="(prefers-color-scheme: dark)"><meta name="robots" content="noindex,nofollow"><title>${escapeHtml(t("productName"))}</title><link rel="icon" href="/icons/favicon-32.png"><script>${INITIAL_THEME_SCRIPT}</script><style>${css}
*{box-sizing:border-box}body{margin:0;background:var(--background);color:var(--foreground);font:var(--text-body)/1.6 system-ui,sans-serif}header{padding:max(1rem,env(safe-area-inset-top)) max(1.5rem,env(safe-area-inset-left));display:flex;gap:.625rem;align-items:center;font-size:var(--text-brand);font-weight:650;border-bottom:1px solid var(--border);background:var(--card)}header img{width:1.875rem;height:1.875rem}main{min-height:calc(100dvh - 5rem);display:grid;place-items:center;padding:2.5rem max(1.5rem,env(safe-area-inset-right)) max(3rem,env(safe-area-inset-bottom)) max(1.5rem,env(safe-area-inset-left))}.copy{max-width:26.25rem;text-align:center}.icon{width:4rem;height:4rem;display:grid;place-items:center;margin:0 auto 1.5rem;border:1px solid var(--border);border-radius:var(--radius-dropzone);background:var(--card);color:var(--muted-foreground)}h1{font-size:var(--text-hero);line-height:1.2;margin:0 0 1rem;letter-spacing:-.04rem}p{color:var(--muted-foreground);margin:0}button{margin-top:1.75rem;min-height:var(--control-height);min-width:11.25rem;border:0;border-radius:var(--radius-control);padding:.75rem 1.5rem;background:var(--primary);color:var(--primary-foreground);font:600 var(--text-small)/1.5 system-ui,sans-serif;cursor:pointer}button:focus-visible{outline:2px solid var(--ring);outline-offset:3px}@media(max-width:40rem){h1{font-size:var(--text-offline-title)}button{width:100%}}</style></head><body><header><img src="/brand/clipverti-mark.svg" alt="" width="30" height="30"><span>${escapeHtml(t("productName"))}</span></header><main><div class="copy"><div class="icon" aria-hidden="true">OFFLINE_ICON</div><h1>${escapeHtml(t("pwaOfflineTitle"))}</h1><p>${escapeHtml(t("pwaOfflineDetail"))}</p><button id="retry" type="button">${escapeHtml(t("pwaRetry"))}</button></div></main><script>document.getElementById('retry').addEventListener('click',()=>location.reload());for(const m of document.querySelectorAll('meta[name="theme-color"]'))m.content=document.documentElement.classList.contains('dark')?'${palette.dark.background}':'${palette.light.background}';</script></body></html>`;
// Export the installed lucide icon; no second icon set or hand-drawn glyph.
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { WifiOff } = await import("lucide-react");
const icon = renderToStaticMarkup(
  createElement(WifiOff, { width: 32, height: 32, "aria-hidden": true }),
);
await writeFile(
  path.join(app, "public/offline.html"),
  offline.replace("OFFLINE_ICON", icon),
);
await writeFile(
  path.join(app, "public/_headers"),
  "/sw.js\n  Cache-Control: no-cache, max-age=0, must-revalidate\n  Service-Worker-Allowed: /\n/offline\n  Cache-Control: public, max-age=0, must-revalidate\n",
);
async function sources(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await sources(file)));
    else if (/\.(?:ts|tsx|css|json)$/.test(file) && !file.includes(".test."))
      files.push(file);
  }
  return files;
}
const hash = createHash("sha256");
for (const file of (await sources(path.join(app, "src"))).sort()) {
  hash.update(path.relative(app, file));
  hash.update(await readFile(file));
}
hash.update(offline);
hash.update(await readFile(path.join(app, "package.json")));
const revision = hash.digest("hex").slice(0, 16);
await build({
  configFile: false,
  publicDir: false,
  root: app,
  define: { __CLIPVERTI_PWA_REVISION__: JSON.stringify(revision) },
  build: {
    emptyOutDir: false,
    outDir: "public",
    lib: {
      entry: path.join(app, "src/sw.ts"),
      name: "ClipvertiWorker",
      formats: ["iife"],
      fileName: () => "sw.js",
    },
    sourcemap: false,
    reportCompressedSize: false,
  },
});
console.log(`Public offline shell and service worker built: ${revision}`);
