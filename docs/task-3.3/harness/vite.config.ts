import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  build: {
    outDir: fileURLToPath(new URL("../../../.cache/task-3.3-browser", import.meta.url)),
    emptyOutDir: true,
    sourcemap: false,
  },
});
