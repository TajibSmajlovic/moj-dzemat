import { describe, expect, it } from "vitest";

import { securityHeaders } from "#app/server/security.server";

function productionCsp(path: string): string | undefined {
  return securityHeaders({ isProd: true, path })["Content-Security-Policy"];
}

describe("securityHeaders", () => {
  it("adds a production CSP without affecting development", () => {
    expect(
      securityHeaders({ isProd: false, path: "/" })["Content-Security-Policy"],
    ).toBeUndefined();

    const csp = productionCsp("/");

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-src https://www.youtube-nocookie.com https://www.google.com");
    expect(csp).toContain("https://static.cloudflareinsights.com");
  });

  it("permits WebAssembly only under /admin, where the OCR worker runs", () => {
    expect(productionCsp("/admin/objave/nova")).toContain(
      "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com 'wasm-unsafe-eval'",
    );
    expect(productionCsp("/admin/ocr/worker.min.js")).toContain("'wasm-unsafe-eval'");
    expect(productionCsp("/admin")).toContain("'wasm-unsafe-eval'");
    expect(productionCsp("/objave/admin-vijest")).not.toContain("'wasm-unsafe-eval'");
    expect(productionCsp("/administracija")).not.toContain("'wasm-unsafe-eval'");
  });
});
