// @vitest-environment node
import express from "express";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ocrAssetsRouter } from "../../../server/ocr-assets.server";

let server: ReturnType<express.Express["listen"]>;
let origin: string;

beforeAll(async () => {
  const app = express().use("/admin/ocr", ocrAssetsRouter());

  // On all interfaces, the system may pick a port that another program holds on 127.0.0.1.
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

describe("ocrAssetsRouter", () => {
  it("serves the worker, core builds, and language data with revalidation", async () => {
    for (const file of [
      "worker.min.js",
      "tesseract-core-relaxedsimd-lstm.wasm.js",
      "tesseract-core-simd-lstm.wasm.js",
      "tesseract-core-lstm.wasm.js",
      "bos.traineddata.gz",
    ]) {
      const response = await fetch(`${origin}/admin/ocr/${file}`);

      expect(response.status, file).toBe(200);
      expect(response.headers.get("cache-control"), file).toBe("no-cache");
    }
  });

  it("serves nothing outside the allowlist", async () => {
    for (const file of ["package.json", "..%2F..%2Fpackage.json", "tesseract-core.wasm.js"]) {
      const response = await fetch(`${origin}/admin/ocr/${file}`);

      expect(response.status, file).toBe(404);
    }
  });
});
