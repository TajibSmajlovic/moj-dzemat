# Photo reading in the editor's browser

The admin post form reads the text of a newly added photo and fills fields for
the editor to check: the name on an obituary poster, or the text of another
poster. What the editor sees is in
[Posts](../product-specs/posts.md#reading-photos). This record keeps the
reasons that constrain later changes to where and how reading runs.

## Context

- Tajib allowed photo reading only if it costs nothing: no account, key, quota,
  or per-image price. Otherwise the feature would not be built.
- The production server is one small Fly.io Machine.
- Obituary photos show real people. Until the editor saves the post, the photo
  should not leave the editor's device.
- The production Content-Security-Policy is set on every response, static files
  included, and its `script-src` has no `'wasm-unsafe-eval'`. The OCR engine is
  WebAssembly.

## Decision

### Reading runs in the editor's browser

- tesseract.js 7 and tesseract.js-core 7 (Apache-2.0) run in a dedicated Web
  Worker with the Bosnian model from `@tesseract.js-data/bos`
  (`4.0.0_best_int`). Only the three LSTM core builds are served; tesseract.js
  picks the one the device supports.
- The browser applies the photo's EXIF orientation and scales it to at most
  2000 px on the long edge before reading. The photo is uploaded only when the
  editor saves the post, like any other photo.
- Recognition uses automatic page segmentation (`PSM.AUTO`), not the library's
  default single text block.

### WebAssembly is allowed only on admin pages

- Responses for `/admin` and paths below it add `'wasm-unsafe-eval'` to
  `script-src`. It permits compiling WebAssembly, not JavaScript `eval`. Every
  public page keeps the policy without it.
- The worker, core builds, and model are served from `/admin/ocr/`. Chrome and
  Firefox give a dedicated worker the policy of the worker script's own
  response, not the page's. A worker served from a public path would get the
  public policy and could not compile WebAssembly. Under `/admin` the worker
  gets the admin policy in either browser model.
- The worker starts from that URL (`workerBlobURL: false`). A `blob:` worker
  would need `blob:` in the policy and would not get the `/admin` response
  policy.
- A small Express router serves a fixed allowlist of five files from the
  production dependencies, under the static-file rate limit. It does not check
  the admin session, because the files are public library code.

### Caching

- The files are sent with `Cache-Control: no-cache`, so the browser revalidates
  them instead of using versioned, immutable URLs. tesseract.js builds the core
  and model file names itself, so a version segment would have to be threaded
  through every path. A 304 per file is cheap, and a dependency upgrade can
  never serve a stale engine.
- tesseract.js keeps no copy of the model in IndexedDB (`cacheMethod: "none"`).
  The HTTP cache already holds it, and an IndexedDB copy would outlive a model
  upgrade.
- The service worker handles navigations only, so it never stores these files.
  See [PWA runtime and recovery](pwa-runtime-and-recovery.md).

## Consequences

- Public visitors download nothing extra. An editor downloads the engine and
  model once, when the obituary form opens or on the first transcription, and
  then revalidates them.
- Reading speed depends on the editor's device. It has not been measured on an
  older phone.
- Upgrading tesseract.js or the model needs no URL change. If an upgrade renames
  a core build or the model file, the allowlist in
  [`server/ocr-assets.server.ts`](../../server/ocr-assets.server.ts) must follow,
  or the router answers 404 and reading fails.
- If reading fails, including a poster where no name is found, the form says so
  and the editor fills the fields by hand. Removing `'wasm-unsafe-eval'` from
  the admin policy disables reading in production and leaves manual filling
  working.
- Any other use of WebAssembly, or reading on a public page, needs its own
  policy decision. This exception covers `/admin` only.

## Alternatives rejected

- **A paid or hosted OCR service.** It needs an account and key and costs money
  per image or per month, which Tajib ruled out, and it would send photos of
  real people to a third party before publication.
- **Tesseract on the server.** Its speed would not depend on the editor's
  device, but the Docker image grows, the small Machine spends CPU and memory
  on every read, and the photo is uploaded twice.
- **`'wasm-unsafe-eval'` on every page.** Tajib chose admin pages only; public
  pages have no use for it.
- **The worker on a public path or as a `blob:` URL.** Neither gets the admin
  policy in Chrome and Firefox.
- **Versioned, immutable file URLs.** Rejected for the reasons under Caching.
- **The library's default single-block segmentation.** It read 1 of 10 test
  obituaries where `PSM.AUTO` read 10 of 10.

## Evidence

- Before building, the 10 live obituary photos were read through tesseract.js
  with the `4.0.0_best_int` model. The name parser found all 10 names with
  `PSM.AUTO` and 1 with the default single block. The photos and their text
  stayed outside the repository because they show real people.
- `tests/unit/server/security.server.test.ts` checks that `/admin` and
  `/admin/ocr/` responses carry `'wasm-unsafe-eval'` and that public paths,
  including `/administracija`, do not.
- `tests/unit/server/ocr-assets.server.test.ts` checks the allowlist and the
  revalidation header.
- `tests/e2e/pwa/admin-photo-reading.spec.ts` runs against the production build:
  public pages keep the strict policy and request no reading file, and an editor
  reads a fictional obituary under the admin policy.
- A WebKit run once, locally, read a fictional obituary under the production
  policy. After deployment, Tajib confirmed on an iPhone that the camera picker
  opens and the photo fills in the fields.
