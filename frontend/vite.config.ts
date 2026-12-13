import { rm } from "node:fs/promises";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { mockApi } from "./mock-server";

// The mock's service worker is for development. Keep it out of the build.
function dropMockWorker(): Plugin {
  let outDir = "";
  return {
    name: "drop-mock-worker",
    apply: "build",
    configResolved: (config) => {
      outDir = resolve(config.root, config.build.outDir);
    },
    writeBundle: () =>
      rm(resolve(outDir, "mockServiceWorker.js"), { force: true }),
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    mockApi(),
    dropMockWorker(),
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      manifest: {
        name: "Haven Health Portal",
        short_name: "Haven",
        theme_color: "#0b7a70",
        background_color: "#f4f6f8",
        icons: [{ src: "icon.svg", sizes: "any", type: "image/svg+xml" }],
      },
      // Static files only. There is deliberately no runtimeCaching: Cache
      // Storage is not encrypted, so API responses must never go in it.
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg}"],
        globIgnores: ["mockServiceWorker.js"],
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  // Keycloak only accepts redirects to these exact origins.
  server: {
    port: 5173,
    strictPort: true,
    // `--mode api` sends API calls to the Spring Boot backend.
    proxy: mode === "api" ? { "/api": "http://127.0.0.1:8090" } : undefined,
  },
  preview: { port: 4173, strictPort: true },
  test: { environment: "jsdom" },
}));
