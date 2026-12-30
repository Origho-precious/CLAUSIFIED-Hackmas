import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  root: "src/showcase",
  publicDir: false,
  envDir: false,
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "local-english-model",
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "assets/eng.traineddata.gz",
          source: readFileSync(
            new URL(
              "./node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
              import.meta.url,
            ),
          ),
        });
      },
    },
  ],
  build: { outDir: "../../deploy/demo/site", emptyOutDir: true, assetsInlineLimit: 0 },
});
