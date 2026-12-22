import { defineConfig } from "vitest/config";

// Integration tests: real Prisma queries against SQLite. `globalSetup` migrates
// a template database once per run; `setupFiles` gives every test file its own
// copy and truncates every table between tests.
export default defineConfig({
  test: {
    name: "integration",
    include: ["tests/integration/**/*.test.{ts,tsx}"],
    environment: "node",
    globals: true,
    // A test whose assertions never ran would otherwise pass.
    expect: { requireAssertions: true },
    pool: "forks",
    globalSetup: ["./tests/integration/global-setup.ts"],
    setupFiles: ["./tests/integration/setup.ts"],
  },
});
