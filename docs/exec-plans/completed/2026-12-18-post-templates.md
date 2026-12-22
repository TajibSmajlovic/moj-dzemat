# Prefill new posts from type templates and obituary photos

Status: completed
Updated: 2026-12-21
Owner: Claude (agent), with product decisions from Tajib

## Objective

Make a new post fast and consistent to create on a phone or a laptop. The editor
first chooses what they are publishing. The form then starts from that type's
template. For a `smrtovnica`, the editor adds the photo of the printed obituary.
Free OCR in the editor's browser reads the deceased's name and fills the title,
URL slug, and image description. The editor can still change every value before
saving. A saved post is an ordinary post: no new stored data.

Tajib settled the product decisions on 2026-12-18 in a question-by-question
interview. A second, critical review on the same day checked the plan against
the app's look and feel, UI/UX practice, the OCR library's source, and the test
suite; its corrections are folded in below. The implementation followed on the
same day on `feat/post-templates` and merged into `master` in [PR #208](https://github.com/TajibSmajlovic/moj-dzemat/pull/208). Where the implementation changed a decision, the section below says
so and gives the reason.

## Decisions and reasons

### Creation flow

- **Type first.** `/admin/objave/nova` asks "Šta objavljujete?" with five cards
  linking to `?vrsta=<type>`. The cards are plain links, so they work before
  JavaScript loads. An unknown `vrsta` value shows the picker again. The cards
  follow the type select's order: Obavijest, Hutba, Sergija, Priča, Smrtovnica.
  Each card has the type's icon, its name, and one sentence, for example
  Smrtovnica: "Dodajte fotografiju smrtovnice, ime se popuni samo."
- **Per-type page.** The header reads "Nova smrtovnica", "Nova obavijest",
  "Nova hutba", "Nova priča", or "Nova sergija", with a "Promijeni vrstu" link
  back to the picker. The type select stays in the form and can still be changed;
  the header follows it.
- **"Nova objava" buttons** in the admin list and its empty state open the
  picker.
- **Templates only prefill.** Templates and OCR fill the existing form fields
  (title, slug, type, body, flags, image description). The Prisma schema does not
  change.
- **The editor's input always wins.** Each prefilled field remembers whether the
  editor has changed it. A later template or reading fills a field only while
  that field is empty or still untouched. "Changed" is tracked from user input
  events, never by comparing strings, because the rich editor rewrites HTML (for
  example `text-align:right` becomes `text-align: right`).
- **Switching type** replaces only untouched values that came from the previous
  type's template, including the publish and notification flags. Values that
  came from reading the photo stay; the editor can still change them.
- **A bare template start is not a title.** Saving `Rahmetli` or `Hutba -` alone
  returns "Dopunite naslov." on the title field, on the client and the server.
  The 3-character minimum alone would let them through.

### Slug

- The slug follows the title while a new post is being created, using one rule
  for every type: drop text in parentheses, then slugify. Bosnian letters map
  as `č`/`ć` to `c`, `š` to `s`, `ž` to `z`, `đ` to `dj`. The 80-character limit
  cuts at a word boundary and never leaves a trailing dash.
- The abbreviation `rođ.` becomes `rod`, not `rodj`, matching the table below
  and how editors already write it in live slugs. Added during
  implementation, when the plain `đ` rule produced `rodj`.
- The form sends a hidden `slugSource` field: `title` by default, `manual` once
  the editor types in the slug field. "Napravi iz naslova" sets it back to
  `title` and is shown only while the slug is manual.
- **The server is authoritative.** On create with `slugSource=title`, the server
  derives the slug from the title with the same browser-safe helper. This also
  makes the form work without JavaScript: the slug field may be left empty.
- If a title-derived slug is taken, the server stores the next free `-2`, `-3`,
  and so on, shortening the base so the suffix fits in 80 characters. A taken
  manual slug still returns "Slug je već zauzet. Odaberite drugi."
- A saved post's slug never changes on its own. On the edit page the slug field
  behaves as it does today.
- Below the field the full public address is shown, for example
  `/objave/rahmetli-kadric-haris`. The input has `autocapitalize="none"`
  and `spellcheck="false"`.

| Title                                        | Slug                                    |
| -------------------------------------------- | --------------------------------------- |
| Rahmetli Kadrić (Murat) Haris                | `rahmetli-kadric-haris`                 |
| Rahmetli Hodžić (Ibro) hadži Fata rođ. Mujić | `rahmetli-hodzic-hadzi-fata-rod-mujic`  |
| Hutba - Čovjekov trud na Allahovom putu      | `hutba-covjekov-trud-na-allahovom-putu` |

### Templates per type

| Type         | Title start | Body                                                                             | Defaults                                                  | Image reading                   |
| ------------ | ----------- | -------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------- |
| `smrtovnica` | `Rahmetli ` | Canonical ayah block only (below)                                                | Publish and send notification on; pinned and featured off | Automatic name reading          |
| `hutba`      | `Hutba - `  | Empty; the ayah differs every time                                               | Current defaults                                          | "Prepiši tekst sa slike" button |
| `sergija`    | Empty       | Bank block from contact settings, only when an account is set and shown publicly | Current defaults                                          | "Prepiši tekst sa slike" button |
| `obavijest`  | Empty       | Empty                                                                            | Current defaults                                          | "Prepiši tekst sa slike" button |
| `price`      | Empty       | Empty                                                                            | Current defaults                                          | "Prepiši tekst sa slike" button |

The notification default applies only when Web Push is enabled, as today.

The `smrtovnica` body is exactly the most common existing format (4 of 10 live
posts), and nothing else. Anything more is added by hand:

```html
<h2 style="text-align:right">إِنَّا لِلَّهِ وَإِنَّآ إِلَيۡهِ رَٰجِعُونَ</h2>
<p><em>Mi smo svi Allahovi i mi ćemo se Njemu vratiti.</em> <strong>(El-Bekare; 156.)</strong></p>
```

The `sergija` bank block uses only tags the sanitizer allows:

```html
<h3>Uplate</h3>
<p>Primalac: {bankBeneficiary}<br />Banka: {bankName}<br />Broj računa: {bankAccount}</p>
```

The `posts` feature must not import `contact`, so the `admin.objave.nova` route
loader reads the contact record and passes plain values into the form.

### Obituary photo reading

The lasting decisions from this section and from Security below are recorded
in [Photo reading in the editor's browser](../../design-docs/photo-reading.md).

- OCR runs in the editor's browser with `tesseract.js` 7 (Apache-2.0) and
  `tesseract.js-core` 7. No account, key, quota, or per-image cost. Tajib allowed
  image reading only on that condition.
- Language data is `@tesseract.js-data/bos` 1.0.0, file
  `4.0.0_best_int/bos.traineddata.gz` (1.2 MB). It is the model `tesseract.js`
  itself uses for LSTM-only recognition. The milestone 1 gate read the 10 live
  obituary images through `tesseract.js` with this model: the name parser got
  10 of 10 with automatic page segmentation (`PSM.AUTO`) and 1 of 10 with the
  library's default single-block mode, so the reader sets `PSM.AUTO`.
- Recognition is LSTM-only. Only the three LSTM core builds are served
  (`relaxedsimd-lstm`, `simd-lstm`, `lstm`, about 3.9 MB each before
  compression); `tesseract.js` picks the one the device supports.
- Before reading, the browser applies the photo's EXIF orientation and scales it
  to at most 2000 px on the long edge. It never draws the full-size photo into a
  canvas, because iPhone Safari limits canvas size and a 24-megapixel photo
  exceeds it. The planned grayscale step was dropped: Tesseract binarizes the
  image itself and the gate reached 10 of 10 without it.
- The name is found only with the father's name in brackets, the form every
  live obituary uses. A line without brackets is not taken as a name, so a
  different poster fails into manual filling instead of a wrong title.
- Only the name is used: surname, father's name, `hadži`, given name, nickname,
  and maiden name. Dates, funeral time, cemetery, and mourners stay only in the
  image.
- The read fills:
  - the title, in the editors' existing convention, for example
    `Rahmetli Hodžić (Ibro) hadži Fata rođ. Mujić`, with ALL-CAPS words
    from the poster turned into normal capitalization;
  - the slug, through the shared slug rule;
  - the description of the photo, `Smrtovnica – rahmetli <name>`, cut to the
    existing 160-character limit. Screen readers read it and the lightbox shows
    it as a caption.
- Reading starts as soon as the photo is added, with no extra click. Loading the
  OCR engine starts when the `smrtovnica` form opens, so the first read does not
  wait for the download. Later visits revalidate the files against the browser's
  HTTP cache.
- Filled fields show "Sa slike – provjeri" as text linked to the field with
  `aria-describedby`, not as color alone. The marker disappears once the editor
  changes that field.
- The photo is image 1, which is also the card thumbnail and sharing image.
  Replacing or removing it reads the new image 1 and refills only untouched
  fields. A result for a photo that is no longer image 1 is discarded.
- A failed read, including a poster where no name is found, shows
  "Nisam uspio pročitati ime. Popunite ručno." and changes no field.
- Automatic reading exists only while creating a new post. Existing posts are
  not changed or backfilled, including the 10 live obituaries.

### "Prepiši tekst sa slike"

- A button under each newly added image, for every type except `smrtovnica`, on
  the create and edit pages. It is a button because not every image is a poster.
- The recognized text is appended to the end of the body as paragraphs, as a
  draft for the editor to clean up. The status line then says
  "Tekst dodan na kraj."
- If the title is empty, the tallest recognized line becomes the title
  suggestion, turned from ALL CAPS into sentence case and marked
  "Sa slike – provjeri".

### Phone and laptop

Both are first-class devices; editors publish from either.

- **Image input for every type.** The native file button stays the primary
  control, so keyboard, screen reader, and single-tap users never need dragging.
  On a laptop the same area also accepts a dragged file and a pasted image
  (Ctrl+V or ⌘V, for example an image copied from WhatsApp Web).
- **Paste is handled only when the clipboard holds image files and no text**, so
  pasting text into the title or the editor is never intercepted.
- **Added images accumulate** up to the existing limit of 3, in the order added,
  each with a preview, its description field, and a "Ukloni" button. Today a
  second choice replaces the first. The chosen files reach the multipart
  `images` field through a `DataTransfer` list.
- **Checks before saving**, with the reason shown next to the images:
  JPEG, PNG, or WebP only ("Ovaj format nije podržan. Koristite JPEG, PNG ili
  WebP." — a HEIC file dragged from a Mac is the common case); at most 15 MB per
  image; at most 3 images; and the images together within the request limit,
  checked with the same numbers the server uses. Today an oversized request ends
  in a bare 413 error page instead of the form. Photos are sent as chosen; the
  device does not shrink them (Tajib's decision).
- **The `smrtovnica` form** starts with a large "Fotografija smrtovnice" area. On
  a phone it is a full-width tap target above the fields and opens the gallery
  or camera. On a laptop (`lg` and up) the page widens to `max-w-5xl`, already
  used by 7 admin pages, and the photo stays visible beside the fields so the
  editor can compare the read name with the poster.
- **Status text** for reading uses one `aria-live="polite"` line:
  "Pripremam čitanje…" while the engine loads, "Čitam fotografiju… 40%" while it
  reads, then the result. There is no animated progress bar.

### Security

- The production Content-Security-Policy adds `'wasm-unsafe-eval'` to
  `script-src` only on responses whose path starts with `/admin`. Public
  responses keep the current policy. This permits WebAssembly compilation, not
  JavaScript `eval`.
- **The OCR files are served under `/admin/ocr/`.** Chrome and Firefox
  give a dedicated worker the CSP of the worker script's own response, not the
  page's. The security middleware puts the public CSP on every response,
  including static files, so a worker served from a public path could not
  compile WebAssembly. Serving the worker from `/admin` keeps Tajib's "admin
  pages only" decision literally true and works in both browser models.
- A small Express router, like the existing Storybook router, serves a fixed
  allowlist of five files (worker, three core builds, language data) from
  production dependencies, under the static-file rate limit. It runs in
  development and production. The files are public library code, so the router
  does not check the admin session.
- The files are sent with `Cache-Control: no-cache` instead of the planned
  versioned path with immutable caching. `tesseract.js` builds the core and
  language file names itself, so a version segment would have to be threaded
  through every path; revalidation costs one small request per file and never
  serves a stale engine after a dependency upgrade.
- The worker is started from that URL with `workerBlobURL: false`, so no `blob:`
  worker source is needed and no other directive changes.
- Language data is not kept in IndexedDB (`cacheMethod: "none"`). The HTTP cache
  already holds it, and an IndexedDB copy would survive a model upgrade.
- The photo is read locally and is not sent anywhere before the editor saves.

## Verified starting state

- `app/features/posts/admin/components/post-form.tsx` orders fields as title,
  slug, type, flags, body, images, videos. Nothing in the form depends on the
  type. The slug is typed by hand. A second image choice replaces the first.
- `app/lib/slugify.ts` maps `đ` to `d`, can leave a trailing dash after its
  80-character cut, and has no production caller. Only
  `tests/unit/slugify.test.ts` uses it.
- `app/server/security.server.ts` sets the same headers on every response,
  static files included. The production CSP has no `'wasm-unsafe-eval'` and has
  no `worker-src`, so workers fall back to `script-src 'self'`. CSP is sent only
  in production.
- `npm run test:pwa` already runs Playwright against a production build
  (`NODE_ENV=production`, `npm start`), so it can test OCR under the production
  CSP. The normal e2e suite runs without CSP, in Chromium only.
- `tests/e2e/utils/posts.ts` (`createPostThroughAdmin`), three tests in
  `tests/e2e/posts.spec.ts`, and `tests/integration/posts/post-admin.server.test.ts`
  use `/admin/objave/nova` and expect the form there. They break when the URL
  shows the picker.
- Images are ordered by `position`; the first one is the card thumbnail.
- The request limit is 20 MiB and the per-image limit 15 MB.
- The service worker handles navigations only, so it never caches OCR files.
- The sanitizer allows every tag and style the templates use.
- `CommunityInfo` holds `bankAccount`, `bankBeneficiary`, `bankName`, and
  `showBank`, read through `getCommunityInfo()` in
  `app/features/contact/contact.server.ts`.

## Investigation evidence and unexpected findings

### Live obituaries (public pages on mojdzematdonjemostre.ba, 10 posts)

- Titles already follow `Rahmetli Prezime (Ime oca) [hadži] Ime [rođ. X]`.
- Slugs follow five patterns and contain at least three mistakes:
  a typo in "rahmetli", two words run together without a dash, and a
  misspelled surname. The slugs are not repeated here because they name real
  people.
- Bodies hold only the ayah, in three different formats. One copy is missing its
  first Arabic letter.
- No obituary image has a description.
- Every image is a phone photo of the same funeral home's printed poster, about
  1.42:1 landscape.

### OCR benchmark

Native Tesseract 5.5.5 with `tessdata_fast/bos.traineddata` read all 10 live
obituary images on a Mac, at about 0.55 s per image. A throwaway parser
(page-text keywords such as "DA JE NAŠ DRAGI" and "NAŠA DRAGA", not pixel
positions) extracted:

| Field                                                    | Correct |
| -------------------------------------------------------- | ------- |
| Surname, father's name, `hadži`, given name, maiden name | 10/10   |
| Date of death and age                                    | 10/10   |
| Funeral date and time                                    | 10/10   |

The first parser pass missed two images because of OCR noise: `07.10,2026` and
`DŽZENAZA`. Tolerant matching fixed both. Only the name is used now, so the
production parser is narrower than this benchmark. `tessdata_best` gave the same
results at about 0.72 s.

Announcement posters (mevlud, mekteb enrollment, elections) read usefully but
with stray characters from decorations, which is why transcription is a draft.
The benchmark images and their OCR text stay in session scratch space and are
not committed; they show real people.

### Second review (UI/UX and look and feel)

- The live Storybook shows the create form as one column at 375 px and 1280 px,
  with emerald accents, cream background, Lora section titles, and the native
  "Choose Files" button inside a bordered "Slike" card. The new photo area,
  picker cards, and markers reuse these tokens, `Badge`, and the existing card
  style rather than new colors.
- Common upload guidance: keep a visible button next to drag and drop, make the
  whole area the drop target, validate on selection with the reason shown, and
  preview images before saving. The plan follows all four.
- Prefilled values stay in editable fields (Baymard), and each machine-filled
  field is marked until the editor confirms it by editing.
- Reports from other CMSs (Drupal, Wikimedia) show editors misread a "save"
  button that actually publishes, which led to the save button decision below.

### Unrelated findings (separate tasks, not now)

- Cards and post pages crop images to 16:9 with `object-cover`. That cuts the
  top and bottom of obituaries and most of portrait posters. Tajib decided this
  is a separate task.
- The post form has no warning for unsaved changes. On low-memory Android phones,
  opening the camera from a page can reload it and lose the form. This plan does
  not change that; it is noted as a risk below.

## Decisions from the second review

Tajib answered these on 2026-12-18.

- **The save button names its consequence** on the create page, for every type:
  "Objavi" while "Objavi odmah" is on, otherwise "Sačuvaj". While a notification
  will be sent, the line "Pretplatnici će dobiti obavijest." sits next to the
  button. The edit page keeps "Spremi izmjene". Reason: editors read
  "Sačuvaj" as "save a draft", and `smrtovnica` now publishes and notifies by
  default.
- **Photos are uploaded as chosen**, not shrunk on the device. The form refuses
  an oversized set before sending instead.
- **Type cards keep the type select's order.**
- **Safari is checked twice:** once locally in Playwright's WebKit browser,
  installed on this machine only for that run and not added to CI, and once by
  Tajib on an iPhone after deployment.

## Milestones

Each milestone ends with its focused checks. The full verification runs once, in
milestone 8.

1. **OCR engine gate.** Status: done.
   - Add `tesseract.js`, `tesseract.js-core`, and `@tesseract.js-data/bos` as
     production dependencies. Check knip, which may not see path-only use.
   - Add the `/admin/ocr/` router and the path-dependent CSP, with
     unit tests for both headers.
   - Read the 10 scratch images through `tesseract.js` in a browser and confirm
     the name parser still gets 10/10 with `4.0.0_best_int`. If it does not,
     switch to self-hosting `tessdata_fast` before going further.
   - Prove a read under production headers in the `test:pwa` suite.
2. **Slug rule.** Status: done.
   - Fix `slugify` (`đ` to `dj`, word-boundary cut), add the posts-owned
     slug-from-title helper, `slugSource`, server derivation, and suffixing.
3. **Type picker and template registry.** Status: done.
   - One browser-safe registry keyed by post type: title start, body builder,
     defaults, header text, image-reading mode.
   - The picker, per-type pages, server-rendered initial values, untouched-field
     tracking, type switching, and the bare-title-start validation.
   - The `smrtovnica` ayah, `Hutba - ` title start, and `sergija` bank block.
4. **Image input.** Status: done.
   - Accumulating list with remove, drag and drop, paste, checks, and order.
5. **Obituary reading.** Status: done.
   - Pure name parser and title and description builders, unit-tested with
     fictional OCR text that copies the real noise patterns.
   - Preprocessing, engine preloading, status line, markers, replace and remove
     rules, stale-result handling, failure message, and both layouts.
6. **"Prepiši tekst sa slike".** Status: done.
7. **Save button.** Status: done.
   - Label and notification line from the publish and notify checkboxes.
8. **Tests, specs, stories, and verification.** Status: done.
   - Move existing e2e and integration tests to `?vrsta=` URLs and to the new
     save button label, and add e2e tests for the picker, templates, slug,
     images, reading, transcription, and the save button.
   - Generate the fictional obituary poster at test time from a local HTML
     page, so no image binary is committed. Give the reading test a 60 s
     timeout for the first engine load.
   - Add stories for the picker, the photo area, and the reading states, and
     update `stories/coverage.md`. Done for the picker and the photo area (the
     announcement and `sergija` create forms). The obituary form and the
     reading states have no story: the form preloads the reader from
     `/admin/ocr/`, which the public catalogue must not contact. The e2e tests
     cover them.
   - Update `docs/product-specs/posts.md` and `docs/SECURITY.md`, the only
     document that describes the CSP.
   - Inspect 375 px and 1280 px, light and dark, keyboard focus.
   - Run the reading e2e test once in Playwright's WebKit browser.
   - Run `npm run agent:verify`.

## Acceptance criteria

- [x] `/admin/objave/nova` shows five type cards before JavaScript loads, and
      each card opens the form for its type with the matching page header.
- [x] A new `smrtovnica` form starts with `Rahmetli ` as the title, the
      canonical ayah body, and publish and notification on (notification only
      when Web Push is enabled). A new `hutba` starts with `Hutba - `. A new
      `sergija` contains the bank block only when an account is set and shown
      publicly.
- [x] Switching type or finishing a read never replaces a value the editor
      changed. Saving `Rahmetli` or `Hutba -` alone as the title is refused.
- [x] While creating, the slug follows the title with parenthesized text
      dropped and `đ` mapped to `dj`. A hand-edited slug stops following until
      "Napravi iz naslova". Without JavaScript an empty slug is derived from the
      title. Editing a saved post never changes its slug.
- [x] Saving a title-derived slug that is taken stores the next free `-N`
      suffix. Saving a taken hand-edited slug returns the slug field error.
- [x] Images added by choice, drag and drop, or paste accumulate up to 3, can be
      removed one by one, and keep their order. HEIC, oversized, too large
      together, and fourth images are refused with a reason before saving.
- [x] On the create page the save button reads "Objavi" when the post will be
      published and "Sačuvaj" otherwise, and says when subscribers will be
      notified.
- [x] Adding a fictional obituary photo fills the title, slug, and image
      description, each marked "Sa slike – provjeri". Replacing the photo
      refills only untouched fields. An unreadable image shows the failure
      message and changes no field.
- [x] "Prepiši tekst sa slike" appends the recognized text to the body for
      non-obituary types, and suggests a title only when the title is empty.
- [x] In the production build, `/admin` responses and the OCR worker include
      `'wasm-unsafe-eval'`, public responses do not, and an obituary read
      succeeds (`npm run test:pwa`).
- [x] Public pages request no OCR file.
- [x] 375 px and 1024 px layouts were inspected in light and dark themes for the
      picker, the obituary form, and the reading states, including keyboard
      focus. (The browser pane is 1024 px wide; the two-column obituary layout
      starts at `lg`, 1024 px.)
- [x] `docs/product-specs/posts.md` and `docs/SECURITY.md` describe templates,
      slug rules, local OCR, and the admin CSP exception.
- [x] `npm run agent:verify` passes.
- [x] After deployment, Tajib reads an obituary photo on an iPhone, including
      the camera option of the photo button.

## Verification results (2026-12-18)

- `npm run agent:verify` passes: format, lint, knip, docs and architecture
  checks, 624 unit and integration tests, 63 e2e tests, 12 production PWA
  tests, 210 Storybook tests, and the agent smoke check.
- Manual checks in the isolated runtime: the picker without JavaScript (five
  server-rendered links), each template, the slug rules, adding by picker,
  drop and paste, refusals, replacing and removing the obituary photo (a
  title the editor changed stays; a read of a photo that is no longer first
  is dropped), transcription on the edit page, 375 px and 1024 px, dark
  theme, and keyboard focus on the cards and the photo button.
- Found and fixed during verification: text read from a photo was appended
  as HTML to a saved plain-text body, which the sanitizer then escaped as
  text; the saved body is now turned into paragraphs when the form opens. The
  "Dodajte slike" button had no visible keyboard focus.
- WebKit, once, locally: a fictional obituary was read under the production
  policy with `'wasm-unsafe-eval'`, the worker loaded from `/admin/ocr/`, and
  the title filled. The run needed two local workarounds that do not apply on
  the HTTPS site: WebKit drops the `Secure` session cookie on
  `http://127.0.0.1`, and it applies `upgrade-insecure-requests` there, which
  Chromium does not. The test files for that run stayed outside the
  repository. Tajib confirmed that both the camera picker and photo-based field completion worked on his iPhone after deployment.

## Test data and privacy

Tests, stories, and fixtures use fictional names only. The obituary image
fixture is rendered at test time from a fictional poster page that copies the
real layout. Real obituary photos and their OCR text are never committed.

## Recovery

Nothing here changes stored data or the schema. Reverting the change removes
templates and reading. Posts created in the meantime stay ordinary posts, and
their slugs stay as saved. Reverting the CSP change alone disables reading in
production; manual filling keeps working.

## Risks to check during implementation

- `4.0.0_best_int` accuracy and `tesseract.js` speed on an older phone. The
  benchmark used native Tesseract on a Mac; milestone 1 re-measures accuracy.
- Safari's CSP model for dedicated workers is not documented as clearly as
  Chrome's and Firefox's. Serving the worker under `/admin` covers both models,
  and the WebKit run and iPhone check are recorded above.
- `Permissions-Policy: camera=()` governs `getUserMedia`, not the file picker,
  according to MDN and a WebKit bug discussion; confirm the camera option on a
  real phone.
- A poster from a different funeral home can defeat the keyword parser. The
  failure path then leaves manual filling, which is the intended fallback.
- An Android phone may reload the page when the camera opens and lose the form.
  If that happens in the real-device check, a draft-restore task follows.

## Out of scope

- The image cropping fix (separate task).
- An unsaved-changes warning (separate task if needed).
- Backfilling or editing existing posts.
- Storing structured obituary or event data, for example a funeral time shown
  on cards.
