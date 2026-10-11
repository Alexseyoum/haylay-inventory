import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

// Keep browser profiles and traces off the system temp folder (C:) on this machine.
const scratch = process.env.PW_SCRATCH ?? path.resolve(__dirname, "..", "_scratch", "playwright");
process.env.TMP = process.env.TMP ?? scratch;
process.env.TEMP = process.env.TEMP ?? scratch;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  // Dev mode compiles routes and actions on first use; allow for that in assertions.
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: path.join(scratch, "report") }]],
  outputDir: path.join(scratch, "results"),
  use: {
    baseURL: process.env.PW_BASE_URL ?? "http://localhost:3000",
    // The dev server compiles routes on first hit; allow generous navigation time.
    navigationTimeout: 90_000,
    actionTimeout: 20_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
    // Uses the Chrome already installed on the machine; no browser download.
    channel: "chrome",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1366, height: 800 } }, testIgnore: /responsive\.spec\.ts/ },
    { name: "mobile", use: { viewport: { width: 400, height: 800 }, isMobile: true, hasTouch: true }, testMatch: /responsive\.spec\.ts/ },
  ],
});
