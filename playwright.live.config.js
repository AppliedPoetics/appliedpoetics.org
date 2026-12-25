import { defineConfig, devices } from "@playwright/test";
import baseConfig from "./playwright.config.js";

export default defineConfig({
  ...baseConfig,
  testDir: "./e2e/live",
  testMatch: "**/*.spec.js",
  testIgnore: [],
  outputDir: "test-results/live",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180000,
  expect: { timeout: 30000 },
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-live-report" }],
    ["./e2e/live/support/coverageReporter.js"],
  ],
  use: {
    ...baseConfig.use,
    trace: "off",
    video: "off",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    ...baseConfig.webServer,
    timeout: 180000,
  },
});
