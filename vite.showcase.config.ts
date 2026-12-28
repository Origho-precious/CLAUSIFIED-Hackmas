import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  root: "src/showcase",
  publicDir: false,
  envDir: false,
  plugins: [react(), tailwindcss()],
  build: { outDir: "../../deploy/demo/site", emptyOutDir: true, assetsInlineLimit: 0 },
});
