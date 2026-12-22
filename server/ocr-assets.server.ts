import express from "express";
import { createRequire } from "node:module";

import { OCR_WORKER_FILE } from "../app/features/posts/admin/ocr-assets";

const require = createRequire(import.meta.url);

/**
   The only files the OCR worker requests, served from the production
   dependencies. tesseract.js picks one core build by the device's
   WebAssembly support and fetches `<langPath>/bos.traineddata.gz`.
 */
const OCR_FILES = new Map<string, string>([
  [OCR_WORKER_FILE, require.resolve("tesseract.js/dist/worker.min.js")],
  // Literal specifiers, so dependency checks can see every package in use.
  [
    "tesseract-core-relaxedsimd-lstm.wasm.js",
    require.resolve("tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js"),
  ],
  [
    "tesseract-core-simd-lstm.wasm.js",
    require.resolve("tesseract.js-core/tesseract-core-simd-lstm.wasm.js"),
  ],
  ["tesseract-core-lstm.wasm.js", require.resolve("tesseract.js-core/tesseract-core-lstm.wasm.js")],
  [
    "bos.traineddata.gz",
    require.resolve("@tesseract.js-data/bos/4.0.0_best_int/bos.traineddata.gz"),
  ],
]);

export function ocrAssetsRouter(): express.Router {
  const router = express.Router();

  router.get("/:file", (req, res, next) => {
    const file = OCR_FILES.get(req.params.file);

    if (!file) return next();

    res.sendFile(file, {
      // Revalidate instead of versioning the URL: a 304 is cheap, and a
      // dependency update can never serve a stale worker or model.
      headers: { "Cache-Control": "no-cache" },
      // Paths come only from the allowlist above. A checkout under a dot
      // folder (such as a Git worktree in `.claude/`) must still serve them.
      dotfiles: "allow",
    });
  });
  router.use((_req, res) => {
    res.status(404).type("text").send("OCR asset not found");
  });

  return router;
}
