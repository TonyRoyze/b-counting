import { fileURLToPath, URL } from "node:url";
import { defineConfig, mergeConfig } from "vite";
import webConfig from "../web/vite.config.ts";

export default defineConfig((environment) =>
  mergeConfig(webConfig(environment), {
    root: fileURLToPath(new URL("../web", import.meta.url)),
    server: { port: 1420, strictPort: true },
    build: {
      outDir: fileURLToPath(new URL("./dist", import.meta.url)),
      emptyOutDir: true,
    },
  }),
);
