import { defineConfig } from "vitest/config";

// Unit tests: parallel by default, no DB access. They run in Node, like the
// server code most of them cover; a test that needs a DOM starts with
// `// @vitest-environment happy-dom`.
export default defineConfig({
  test: {
    name: "unit",
    include: ["app/**/*.test.{ts,tsx}", "tests/unit/**/*.test.{ts,tsx}"],
    environment: "node",
    globals: true,
    // A test whose assertions never ran would otherwise pass.
    expect: { requireAssertions: true },
  },
});
