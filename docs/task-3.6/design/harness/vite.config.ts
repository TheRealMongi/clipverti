import { defineConfig } from "vite";
import tailwind from "../../../../apps/web/node_modules/@tailwindcss/postcss/dist/index.mjs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../../../", import.meta.url));
export default defineConfig({
  root: fileURLToPath(new URL("./", import.meta.url)),
  base: "./",
  build: { outDir: root + ".cache/task-3.6-detail-design", emptyOutDir: true, sourcemap: false },
  publicDir: root + "apps/web/public",
  resolve: { alias: { "@": root + "apps/web/src", react: root + "apps/web/node_modules/react", "react-dom": root + "apps/web/node_modules/react-dom", "react-hook-form": root + "apps/web/node_modules/react-hook-form", "@hookform/resolvers": root + "apps/web/node_modules/@hookform/resolvers", zod: root + "apps/web/node_modules/zod", "lucide-react": root + "apps/web/node_modules/lucide-react", sonner: root + "apps/web/node_modules/sonner" } },
  css: { postcss: { plugins: [tailwind({base:root+"apps/web"})] } },
  esbuild: { jsx: "automatic" },
  server: { host: "127.0.0.1", port: 8792, strictPort: true, fs: { allow: [root] } },
});
