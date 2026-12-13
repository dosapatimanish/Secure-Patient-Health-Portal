import { defineConfig } from "@playwright/test";

// Runs against the running stack: `docker compose up -d --build --wait`.
export default defineConfig({
  testDir: "tests",
  // The admin test disables an account others sign in with, so no parallel runs.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: "https://localhost:8443",
    // The demo certificate is self-signed.
    ignoreHTTPSErrors: true,
    // Set PLAYWRIGHT_CHANNEL=msedge or chrome to use an installed browser.
    channel: process.env.PLAYWRIGHT_CHANNEL,
    // No traces or screenshots: they would record passwords and tokens.
  },
});
