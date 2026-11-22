import { defineConfig } from "@playwright/test";

// Runs inside the Playwright container against the dev stack (`make e2e`).
export default defineConfig({
  testDir: "tests",
  outputDir: "test-results",
  reporter: [["list"]],
  timeout: 60_000,
  use: {
    baseURL: process.env.BASE_URL ?? "http://frontend:5173",
    browserName: "chromium",
    viewport: { width: 390, height: 760 },
    hasTouch: true,
    trace: "retain-on-failure",
  },
});
