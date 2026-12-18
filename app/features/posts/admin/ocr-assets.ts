/**
   Where the browser loads the OCR worker, its WebAssembly core, and the
   Bosnian language data. The path sits under `/admin` so the admin
   Content-Security-Policy, which permits WebAssembly, also covers the worker.
 */
export const OCR_ASSETS_PATH = "/admin/ocr";
export const OCR_WORKER_FILE = "worker.min.js";
