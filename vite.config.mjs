import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { visualizer } from "rollup-plugin-visualizer";

// Anubis on prod challenges browser UAs; use a non-browser UA so local fetches get JSON
const prodProxy = {
  target: "https://wso.williams.edu",
  changeOrigin: true,
  secure: false,
  headers: {
    "User-Agent": "wso-react-dev-proxy",
  },
};

// Set WSO_API_PROXY=http://localhost:8080 to send /api to a local wso-go backend
const apiProxy = {
  target: process.env.WSO_API_PROXY || "https://wso-dev.williams.edu",
  changeOrigin: true,
  secure: false,
  headers: {
    "User-Agent": "wso-react-dev-proxy",
  },
};

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    mode === "analyze" && visualizer({ open: true, gzipSize: true }),
  ],
  define: {
    global: "globalThis",
  },
  optimizeDeps: {
    rolldownOptions: { transform: { define: { global: "globalThis" } } },
  },
  server: {
    port: 3000,
    proxy: {
      "/api": apiProxy,
      // Board images live with the API
      "/pic/board": apiProxy,
      // Pictures stay on wso-dev even when /api goes to a local backend.
      "/pic": { ...apiProxy, target: "https://wso-dev.williams.edu" },
      // fetch JSONs from prod
      "/dining.json": prodProxy,
      "/library.json": prodProxy,
      // jobs only on wso-dev for now
      "^/mobile/(daily_messages|events)": {
        ...apiProxy,
        target: "https://wso-dev.williams.edu",
      },
      "^/courses(-.*)?\\.json": prodProxy,
    },
  },
  build: {
    // deploy.yml copies from build/
    outDir: "build",
    sourcemap: true,
  },
  test: {
    globals: true,
    environment: "jsdom",
  },
}));
