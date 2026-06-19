import react from "@vitejs/plugin-react";
import legacy from "@vitejs/plugin-legacy";
import { defineConfig } from "vite";

// https://vitejs.dev/config/
export default defineConfig({
  base: "/",
  server: {
    host: true, // Listen on all addresses (needed for Docker)
    port: 3000,
    strictPort: true,
    watch: {
      usePolling: true, // Enable polling for Docker volume watches
    },
    proxy: {
      // Meshkit HTTP API (npm run ipfs:server → port 4100)
      "/meshkit": {
        target: "http://127.0.0.1:4100",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/meshkit/, ""),
      },
      "/api/v0": {
        target: "http://127.0.0.1:5001",
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: true, // Listen on all addresses for preview mode
    port: 3000,
    strictPort: true,
    proxy: {
      "/meshkit": {
        target: "http://127.0.0.1:4100",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/meshkit/, ""),
      },
      "/api/v0": {
        target: "http://127.0.0.1:5001",
        changeOrigin: true,
      },
    },
  },
  plugins: [
    react(),
    // legacy({
    //   targets: ['defaults', 'android >= 7', 'chrome >= 60'],
    //   additionalLegacyPolyfills: ['regenerator-runtime/runtime']
    // })
  ],
  define: {
    __DATE__: `'${new Date().toISOString()}'`,
    global: "globalThis",
  },
  build: {
    target: "es2020",
    minify: "esbuild",
    sourcemap: false,
  },
  esbuild: {
    target: "es2020",
    drop: process.env.NODE_ENV === "production" ? ["console", "debugger"] : [],
  },
  optimizeDeps: {
    esbuildOptions: {
      target: "es2020",
    },

  },
});
