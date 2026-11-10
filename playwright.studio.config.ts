import { defineConfig, devices } from "@playwright/test";

// Studio acceptance tests. Needs no local Postgres: they use the Studio demo sign-in and file store.
// Run against a running app: E2E_BASE_URL=http://localhost:3000 npx playwright test -c playwright.studio.config.ts
export default defineConfig({
  testDir: "tests/e2e-studio",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000", trace: "retain-on-failure", screenshot: "only-on-failure", acceptDownloads: true },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 860 } } }],
});
