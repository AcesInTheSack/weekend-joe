import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  root: fileURLToPath(new URL("./ios-web", import.meta.url)),
  publicDir: fileURLToPath(new URL("./public", import.meta.url)),
  base: process.env.DEMO_BASE || "/",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    outDir: fileURLToPath(new URL("./ios-dist", import.meta.url)),
    emptyOutDir: true,
  },
});
