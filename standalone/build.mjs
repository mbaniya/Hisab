import { build } from "vite";
import react from "@vitejs/plugin-react";
await build({
  configFile: false,
  root: "standalone",
  publicDir: "../public",
  plugins: [react()],
  build: { outDir: "../standalone-build", emptyOutDir: true },
});
