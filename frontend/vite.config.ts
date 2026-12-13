import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  // Keycloak only accepts redirects to this exact origin.
  server: { port: 5173, strictPort: true },
  test: { environment: "jsdom" },
});
