import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./qa-agent/scenarios",

  fullyParallel: false,
  workers: 1,

  reporter: [
    ["list"],
    ["html", {
      outputFolder: "qa-agent/evidence/html-report",
      open: "never"
    }]
  ],

  use: {
    baseURL: process.env.QA_BASE_URL || "http://localhost:5173",
    browserName: "chromium",
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure"
  },

  outputDir: "qa-agent/evidence/test-results"
});
