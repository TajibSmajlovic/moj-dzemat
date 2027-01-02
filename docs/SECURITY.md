# Security

This document owns the application security model and engineering rules.
[`.github/SECURITY.md`](../.github/SECURITY.md) owns private vulnerability
reporting instructions.

## Trust boundaries

- Public visitors may read published content and submit anonymous questions,
  event sign-ups or Web Push subscription changes.
- Staff accounts come from the initial administrator bootstrap or a private
  invitation. There is no public registration.
- Every route, form, upload, environment variable, database read, email request,
  and push-service response is an untrusted boundary until validated.
- Browser storage, service workers, email providers, push services, proxies, and
  Fly infrastructure are outside the application process trust boundary.

## Authentication and authorization

- `ADMIN_SEED_EMAILS` initializes administrators once, in the same transaction
  that creates the protected role. The database owns access thereafter. See the
  [upgrade and recovery steps](RELIABILITY.md#staff-access-upgrade).
- Each enabled account receives the union of its roles. Only membership of the
  protected role by ID confers administrator access. An account without a known
  grant cannot sign in. Suspending a user preserves the record for attribution.
- Each staff or role change rechecks the acting administrator in a transaction.
  Promoting an activated account also requires the acting administrator's password.
  The last enabled administrator with a password cannot be removed. Assigned roles
  cannot be deleted. Invitations and password confirmations are rate limited by actor.
- Admin routes use the middleware in
  [`app/features/auth/admin-auth-middleware.server.ts`](../app/features/auth/admin-auth-middleware.server.ts).
  Every resolved admin route pattern needs a requirement in
  [the route policy](../app/features/auth/auth-routes.ts). Unknown routes fail closed.
  Public routes explicitly check access before serving private media. Check mixed
  capabilities again in loaders and actions, including project news and contact pickers.
- The session cookie contains only a signed session id. It is `HttpOnly`,
  `SameSite=Lax`, limited to the application path, and `Secure` in production.
  The SQLite session row owns identity and expiry.
- Sessions last at most 30 days. Password changes delete all existing sessions
  before creating the replacement login session. Effective access changes and
  suspension revoke sessions and advance the account's access version in the same
  transaction. Renames and redundant grants preserve sessions.
- Password-reset links last 10 minutes, use a rotating secret keyring, and bind
  to the current password and access versions. Invitations use the same mechanism.
  Password writes atomically check both versions and revoke sessions only when
  the write wins. First-time setup uses
  the unique password row to consume the link once. Concurrent submissions and
  sequential replays cannot overwrite a successful reset.
- Passwords must have at least 10 characters and are rejected when the existing
  password validation identifies them as publicly breached. Hashing uses bcrypt
  with cost 10. New passwords must fit within 72 UTF-8 bytes; form validation,
  server validation, and hashing reject inputs that bcrypt would truncate.
  Login retains bcrypt's existing comparison behavior so legacy long-password
  users can still authenticate and use the reset flow to choose a compliant
  password. Existing hashes do not reveal the original password's byte length.
- Unknown and passwordless accounts perform a valid dummy bcrypt comparison at
  the same cost as password verification before returning the generic credential
  error. This avoids a fast failure caused by a missing password hash.

New-password checks send only the first five characters of a SHA-1 password hash
to Have I Been Pwned. The lookup has a two-second timeout and fails open when the
service is unavailable; local minimum-length and maximum-byte requirements still apply.

Admin state-changing forms rely on same-site cookies, the production
`form-action 'self'` policy, and same-origin routes. Do not loosen cookie or CSP
behavior, accept cross-origin mutations, or add untrusted same-site origins
without revisiting the CSRF model.

## Public write protection

Login, password reset, anonymous Q&A, event sign-ups, and subscription endpoints
use the shared validation and abuse controls appropriate to each flow:

- Zod validates shape, limits, and normalization on the server.
- Signed honeypot tokens reject filled, forged, instant, and stale submissions.
  A stale event sign-up keeps its values and asks the visitor to send it again.
- Per-IP rate limiters bound login, password reset, Q&A, event sign-ups, Web Push,
  and page and file requests for the current single-process topology. Sign-ups
  allow 60 an hour, because a mosque full of people can share one address.
  Files under `/assets/` have their own higher limit, because one first visit
  loads about 100 of them and visitors on one network can share an address. The
  server logs a warning without the address when a page or file limit is reached.
- Forgot-password responses do not reveal whether an email address exists.

`HONEYPOT_SKIP_MIN_AGE`, `DISABLE_RATE_LIMITING`, and `ENABLE_TEST_ROUTES` are
test-only flags. Environment validation rejects them when enabled in production.

## Content and upload safety

- The HTTP entrypoint counts received body bytes before exposing them to
  middleware or form parsers. It rejects bodies over 20 MiB, including chunked
  transfers without Content-Length, and closes the connection after the 413.
  Declared oversized bodies are rejected before receiving their contents.
- Each uploaded image is limited to 15 MiB, checked by content signature,
  decoded with Sharp, orientation-normalized, metadata-stripped, resized to a
  2000 pixel maximum edge, and re-encoded as WebP.
- Post, project, and guide bodies are sanitized on write to the editor's supported tags and
  text-alignment styles. Links may be relative or use `http`, `https`, or
  `mailto`; protocol-relative URLs and other explicit schemes are rejected.
- Public queries select only published posts, published projects, published guides,
  and answered, non-hidden questions.
- Phone numbers in guides are entered by editors after the person agrees. They
  never appear in code, prepared texts, or fixtures.
- Payment details of a project live in their own table and reach visitors only
  through `app/features/projects/project-contributions.ts`, while the project is
  published and collecting.
  The history of amounts and its editors are never part of a public loader.
- Resource loaders must enforce the same publication and authorization rules as
  the page that references the resource.

## Event sign-ups

A sign-up holds a name and a number of people. It is the only place where
visitors leave a name.

- Only editors read the whole list. Public loaders return the visitor's own
  sign-ups and how many places are left, without the number of places, because the
  two together give the total. With the public list on, they also return
  the total and the people who asked to be on it. The server shortens a name to
  initials unless the person chose the full name and an editor approved it.
- A random 192-bit token is the only permission to change or cancel a sign-up.
  Neither the page address nor the sign-up id alone grants anything. Sending the
  same form again returns the saved sign-up with its token, so the public list
  never carries the ids.
- The browser keeps its tokens in an `HttpOnly`, `SameSite=Lax` cookie limited to
  `/dolazim`. `/dolazim/link/:token` moves a token from a shared link into that
  cookie and redirects. That route stays outside the public layout, because the
  layout loads page statistics that see every address.
- Sign-ups become unreachable and are deleted on the seventh day after the last date of the event.
  Page visits and the reminder clock both start the deletion, at most once an
  hour. A suspended Machine deletes them when it wakes.
- Every database connection sets `secure_delete`, so SQLite overwrites deleted
  rows instead of leaving them in free pages. Copies that Fly makes of the volume
  expire on their own schedule, so the form promises deletion from the
  application only.

## Secrets, personal data, and logs

- Runtime secrets are parsed and validated in
  [`app/server/env.server.ts`](../app/server/env.server.ts). Never put secret
  values in source, fixtures, runtime manifests, screenshots, or task output.
- Session and password-reset secrets support zero-downtime key rotation. The
  first configured value signs new data and all configured values verify it.
- Web Push endpoint and key material are encrypted at rest. A one-way endpoint
  hash and four category switches are queryable. Settings changes require
  matching subscription keys and an exact origin. The reminder clock uses a
  separate bearer secret for empty POST requests. It receives no content,
  subscriber details or delivery credentials. Rotation and retention details live in
  [the Web Push guide](design-docs/web-push.md#privacy-and-retention).
- Pino redacts credentials, tokens, cookies, email addresses, recipients, IP
  addresses, and common nested forms of those values. Keep operational ids only
  when they are needed to diagnose a request or domain event.
- Logged request paths omit query strings and replace password-reset and event
  sign-up tokens with a route placeholder, including route-data requests.
- Offline post snapshots exclude sessions, admin state, author and media ids,
  announcements, contact information, and payment details that the app adds to a
  page. See
  [the PWA data boundary](design-docs/pwa-runtime-and-recovery.md#runtime-and-offline-data-boundaries).

## HTTP and deployment controls

Express applies baseline response headers to static assets, SSR, resource
routes, and errors. Production adds HSTS and a restrictive CSP. The app disables
the Express signature, redirects non-canonical production hosts, and never
returns middleware stack traces to the client.

The static `/storybook/` catalogue has its own CSP and permits same-origin
framing through `X-Frame-Options: SAMEORIGIN` and `frame-ancestors 'self'`.
App and admin responses retain `DENY` and `frame-ancestors 'none'`. See the
[catalogue production policy](../stories/README.md#production-behavior).

Photo reading compiles WebAssembly in the editor's browser. Only `/admin` and
paths below it add `'wasm-unsafe-eval'` to `script-src`; every public page keeps
the policy without it. The reader's worker, engine, and Bosnian language data
are served from `/admin/ocr/` by an allowlist of five files in
[`server/ocr-assets.server.ts`](../server/ocr-assets.server.ts), under the
static-file rate limit, with `Cache-Control: no-cache`. tesseract.js loads its
worker from that same-origin path (`workerBlobURL: false`), so the policy needs
no `blob:` script source, and it keeps no copy of the language data in
IndexedDB (`cacheMethod: "none"`). The reasons are recorded in
[Photo reading in the editor's browser](design-docs/photo-reading.md).

Production configuration and secrets live outside the repository. Do not deploy
an E2E build, enable development routes, weaken TLS or canonical-host behavior,
or use real production credentials in local or browser tests.

## Security change checklist

For changes touching auth, forms, uploads, HTML, PWA storage, email, Web Push,
logs, resource routes, environment variables, or deployment:

1. Identify data collected, who can read or mutate it, and its retention.
2. Recheck authentication, authorization, validation, size, and rate boundaries.
3. Exercise the closest unauthorized, invalid, oversized, expired, and retry
   path supported by the feature.
4. Confirm logs and test artifacts do not expose secrets or personal data.
5. Run focused tests while working and the
   [full verification](development/testing.md#full-verification) before opening the
   pull request.

The current in-memory abuse controls assume one application process. Scaling to
multiple Machines requires shared rate-limit state and a review of every
process-local cache and dispatcher, as tracked in
[the tech-debt tracker](exec-plans/tech-debt-tracker.md).
