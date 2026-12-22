import { defineConfig } from "vitest/config";

/**
 * Root Vitest config. Declares the two projects via absolute
 * config-file paths so Vitest 4 doesn't resolve them relative to the
 * currently-matched spec file's directory (which breaks when only one
 * project is selected via `--project`).
 */
export default defineConfig({
  test: {
    // Password hashing tests need real CPU time. Using every core makes them time out when
    // `agent:verify` runs builds and browsers beside them, and saves almost nothing alone.
    maxWorkers: "50%",
    projects: [
      `${import.meta.dirname}/vitest.unit.config.ts`,
      `${import.meta.dirname}/vitest.integration.config.ts`,
    ],
  },
});
