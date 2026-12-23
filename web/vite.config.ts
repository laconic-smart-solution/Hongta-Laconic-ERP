import { resolve } from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const ROOT = import.meta.dirname;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  css: {
    postcss: {
      plugins: [],
    },
  },
  resolve: {
    alias: {
      "@": resolve(ROOT, "./src"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/tutorials": {
        target: "http://localhost:8088",
        changeOrigin: true,
      },
      "/api": {
        target: "http://localhost:8088",
        changeOrigin: true,
      },
    },
  },
});
