import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

import { LOCAL_ONLY_BROWSER } from "./tests/e2e/utils/environment";

const runtimeConfigured = Boolean(
  process.env.E2E_TEST_PORT &&
  process.env.E2E_TEST_TEMP_DIR &&
  process.env.E2E_TEST_DATABASE_PATH &&
  process.env.DATABASE_URL,
);
const port = process.env.E2E_TEST_PORT ?? "3000";
const temporaryDirectory = process.env.E2E_TEST_TEMP_DIR ?? path.resolve("test-results");
const databaseUrl = process.env.DATABASE_URL ?? "file:./unconfigured-e2e.db";
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  testIgnore: ["**/pwa/**", "**/visual-review/**"],
  fullyParallel: false,
  workers: 1,
  // A committed `test.only` would otherwise skip every other test in CI.
  forbidOnly: Boolean(process.env.CI),
  failOnFlakyTests: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  outputDir: process.env.CI
    ? path.resolve("test-results")
    : path.join(temporaryDirectory, "test-results"),
  timeout: 30_000,
  expect: { timeout: 5000 },
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    launchOptions: LOCAL_ONLY_BROWSER,
    // This suite runs against a production build, which registers the service
    // worker. Blocking it keeps the extra fetch-interception layer out of these
    // tests; the focused suite in `tests/e2e/pwa` owns that behaviour.
    serviceWorkers: "block",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  globalSetup: "./tests/e2e/global-setup.ts",
  webServer: {
    // Start the app for e2e with test env overrides (.env base, e2e DB, test
    // routes). `NODE_ENV=test` serves the `npm run build:e2e` artifact rather
    // than the Vite dev server, so no test pays for on-demand dependency
    // optimisation. It cannot be `production`, because the environment schema
    // rejects the test-only flags below in that environment.
    command: runtimeConfigured
      ? "node --env-file=.env --import tsx server/index.ts"
      : "node -e \"console.error('Use npm run test:e2e to create an isolated runtime.'); process.exit(1)\"",
    url: `${baseURL}/resources/healthcheck`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      NODE_ENV: "test",
      ENABLE_TEST_ROUTES: "true",
      HONEYPOT_SKIP_MIN_AGE: "true",
      DISABLE_RATE_LIMITING: "true",
      DATABASE_URL: databaseUrl,
      APP_URL: baseURL,
      PORT: port,
    },
  },
});
