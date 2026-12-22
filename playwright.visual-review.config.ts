import { defineConfig, devices } from "@playwright/test";

/** Checks the pull request screenshot tool on small static pages, without the app. */
export default defineConfig({
  testDir: "./tests/e2e/visual-review",
  outputDir: "test-results/visual-review",
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { ...devices["Desktop Chrome"] },
});
