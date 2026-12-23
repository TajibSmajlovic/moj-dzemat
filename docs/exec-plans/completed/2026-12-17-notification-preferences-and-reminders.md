# Let visitors choose posts, date reminders and announcement alerts

Status: completed
Updated: 2026-12-22
Owner: Moj Džemat implementation agent

## Objective and scope

Give each browser one anonymous subscription with three independent choices.
An editor can notify on a post's first publication, schedule one reminder for
an important date, or send an immediate alert when activating the announcement
bar. A reminder must start on time even if nobody opens the site.

The application, schema migration and independently deployable reminder clock
are implemented locally. Deployment, production wake-up checks and real-device
receipt remain open. No production subscribers were used.

### Acceptance criteria

Checks below describe local evidence. Final delivery requires receipt and
navigation checks on real devices.

- [x] **Nove objave.** Every new post form starts checked for all five types.
      Changing type, returning from validation, saving a draft or reopening it
      preserves an explicit choice. An unchecked submission stays off. Existing
      drafts keep their stored values. First publication remains the only chance
      to notify, including direct publication and the admin list action.
- [x] **Važni datumi.** Dates start with no reminder. An editor can choose the
      previous day at 18:00 or the same day at 09:00, both in Europe/Sarajevo,
      and optionally write a short message. Fixed annual dates repeat once per
      occurrence. A reminder expires one hour after its scheduled instant.
- [x] **Važna obavještenja.** The send option starts unchecked and requires an
      explicit activation. Allow one alert per banner. A silent first activation
      leaves that option available for later. Ordinary edits, deactivation,
      deletion and automatic replacement never trigger an alert.
- [x] **Visitor control.** Existing subscriptions receive posts only until
      changed. New visitors start with only posts selected and can change that
      before granting permission. Any nonempty combination works. Turning off
      everything unsubscribes. Changes apply to this browser immediately after
      successful save, including work still waiting to send.
- [x] **Delivery.** A repeated action, scheduler run or restart creates no
      second logical send. Obsolete or expired work is discarded. Taps lead to
      current public information. A failed push service never blocks publishing.
- [x] **Privacy.** Keep encrypted subscription material, anonymous use, no
      tracking of opens or clicks, no new public accounts and no sensitive logs.
      The site remains readable without JavaScript, permission or push support.

Exclude Q&A and admin alerts, post-type filters, prayer-time alerts, weekly
summaries and configurable send times.

## Verified starting state

Inspected `master` at `75c9e79` on 2026-12-17. Recheck the working tree at
implementation time. The observations below come from the repository.

| Area          | What drives the change                                                                                                                                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Posts         | `app/features/posts/admin/components/post-form.tsx` falls back to unchecked. `post-schema.ts` treats an absent checkbox as false. `post-persist.server.ts` and `post-admin.server.ts` both record first publication. The edit loader checks the permanent decision. |
| Subscription  | `app/routes/resources.web-push.subscription.tsx` accepts PUT and DELETE. The browser syncs about once per day. The enabled card promises only new posts. The compact prompt and archive use the same card.                                                          |
| Delivery      | `PostNotification` stores one decision per post. `PushDelivery` refers to it and is unique per notification and endpoint hash. The current sender checks publication, snapshots the title and retries for up to 24 hours.                                           |
| Dates         | `ImportantDate.date` stores a calendar day as UTC midnight. The homepage query projects recurring dates only within the current year. On 31 December this query cannot find a 1 January reminder.                                                                   |
| Announcements | `admin.obavijesna-traka.tsx` supports create, edit and list toggle. Activating one hides the others and invalidates a process-local cache. A banner allows 500 characters, while the service worker accepts a 240-character body.                                   |
| Runtime       | `app/root.tsx` and post mutations kick a bounded dispatcher. `fly.toml` permits suspension with zero running Machines. The v1 worker accepts only paths under `/objave/`. Both scheduling and click handling need explicit changes.                                 |

## Implementation sequence

Milestones 1–5 are implemented and tested locally. Milestone 6 has a tested
Worker bundle and route. Activation and verification on Fly and Cloudflare
remain separate release steps.

### 1. Migrate the delivery model without replaying posts

Keep one subscription, one durable notification decision and one delivery
per chosen endpoint. Continue to own delivery in `app/features/web-push/`.
Keep the posts contract in `post-publication.server.ts`. Use route composition
for calendar and banner changes, passing the same Prisma transaction to the
source and notification operations. Follow the [architecture rules](../../architecture/boundaries.md).
Keep new cross-feature imports out of feature internals.

1. Add three non-null preference flags to `PushSubscription`. Migrate existing
   rows to posts on, dates off and announcements off. Keep endpoint uniqueness,
   key encryption, expiration and existing cleanup.
2. On `ImportantDate` store a validated reminder choice, optional custom text
   and indexed nullable `nextReminderAt` in UTC. Existing rows start off.
   Keep reminder-only fields out of the public date selection.
3. Generalize `PostNotification` into `PushNotification`. Use a discriminated
   source in application code and a database-unique, non-null decision key.
   Preserve row IDs, foreign keys, immutable post decisions (including legacy
   skips), deadlines, delivery statuses, attempts, leases and snapshot data.
   Backfill each existing decision from its post ID. Keep source identifiers
   independent of cascading content deletion. Migrate all Prisma consumers,
   raw SQL, edit loaders, tests and fixtures together.
4. Store only the content needed for dispatch. Keep decision identity after
   cleanup. Clear obsolete new-category message snapshots after completion and
   keep the existing 30-day terminal delivery cleanup. Create a Prisma migration
   and regenerate the client. Rehearse on empty and populated temporary SQLite
   databases, compare row counts and keys, and run foreign-key checks.

| Source | Unique decision                                                                  | Recipient selection             | End of delivery                                                                        |
| ------ | -------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------- |
| Post   | Post ID at first publication, including skips                                    | Chosen at publication           | Existing 24-hour deadline, unpublish or delete                                         |
| Date   | Date row ID and occurrence year, or a fixed once-only key for a nonrecurring row | Chosen when due work is claimed | Scheduled time + one hour, cancellation or invalidation                                |
| Banner | Banner ID at first requested send                                                | Chosen on explicit activation   | Deactivation, replacement, message change, deletion or one hour, whichever comes first |

Namespace keys by source. A recurring date uses the **event year**, even when
the reminder is sent the preceding December. Keep a consumed occurrence consumed
if its title, date, timing or recurrence settings change. When switching between
annual and one-off, check prior decisions for the same row and occurrence before
creating a new key. Prevent a second send even when there were zero recipients.

Insert the decision and delivery rows atomically. Retain uniqueness on
`(notificationId, endpointHashSnapshot)`. Acquire leases with conditional
updates and keep network calls outside write transactions. Keep the existing
retry policy within each deadline and use stable push topics and notification
tags for retries. An interrupted network request can leave provider acceptance
unknown. Promise deduplication of queued work, never exactly-once screen display.

### 2. Make recipient selection explicit

- Extend the subscription schema and resource action. Keep the current exact
  origin check, request size and rate limits, endpoint validation, encryption,
  no-store responses and DELETE cleanup. Parse a complete set of three booleans
  on explicit saves. Reject partial, malformed or empty selections. The client
  routes the all-off choice through the existing unsubscribe flow.
- Keep the legacy subscription-only PUT and its 204 response compatible.
  A routine sync refreshes keys and expiry only. It must never overwrite saved
  choices. Add an explicit read/sync request that returns the server's current
  choices after verifying the browser subscription. Do not use a public URL,
  query string or a bare endpoint hash to read settings.
- Keep the database authoritative. In `web-push.tsx`, load choices when opening
  settings even if the 24-hour refresh is not due. Separate unsaved form values
  from confirmed ones. Apply saves immediately, show retry on failure and never
  substitute default choices during a failed read. Preserve the selection on
  endpoint rotation using the last confirmed choices for this device. Validate
  stored data and ask for reconfirmation if prior choices cannot be recovered.
  Never silently opt a dates-only visitor into posts.
- For each enqueue, select only unexpired subscribers who chose that category.
  Opting out cancels outstanding work for that category in the same transaction.
  Recheck consent, source validity, deadline and lease ownership just before
  sending. Later opt-in does not replay an existing notification. Already
  accepted messages cannot be recalled.
- Update `WebPushCard`, `WebPushPrompt`, the provider and Storybook fixtures.
  Keep permanent controls on `/objave`. The compact prompt opens the same
  choices before asking for native permission. Show a summary of saved choices,
  a way to edit and a way to unsubscribe. Keep installation guidance, denied,
  unsupported, paused, dismissal and failed-cleanup behavior. Ensure native
  permission follows an explicit user gesture. Test keyboard and small screens.

### 3. Preserve post behavior and support new tap destinations

- In `post-form.tsx`, default only a fresh new-post checkbox to checked.
  Preserve explicit unchecked values through failed submissions and type changes.
  Use the persisted value on edit. Leave the server's missing-field interpretation
  false and keep disabled or already decided states safe. A draft saved with
  notifications unavailable must not acquire a hidden opt-in. Keep the permanent
  skip when publishing with push disabled or unchecked.
- Keep the v1 post payload, tag and stable post resolver working. Extend
  `app/features/pwa/service-worker.ts` with a capability for the new targets.
  The updated worker must answer the old handshake too. Only expose new opt-ins
  after verifying the **active** worker supports the new payload. Verify both
  worker generations during rollout.
- Keep one payload format. The server sends the target path, and the worker opens
  only a post or the exact homepage address of a banner or a date. Route date taps to the matching
  homepage row and announcement taps to the active banner. Provide a readable
  full message on arrival even when the usual layout truncates it. If the item
  has disappeared, return to the public homepage without showing stale text.
  For a 1 January reminder on 31 December, explicitly resolve the upcoming
  occurrence on tap without widening the normal homepage list.
- Enforce the current byte and field limits, same-origin checks and separate
  stable tags per decision. Test open and closed windows and fallback navigation.
  Do not cache private preferences, notification history or admin pages.

### 4. Author and schedule important dates

- Extend `important-date-schema.ts`, admin form, list, loader and
  `admin.vazni-datumi.tsx`. Offer **Bez podsjetnika**, **Dan ranije** and
  **Na dan događaja**. Display the next local send time before saving. Offer
  an optional trimmed 240-character message only for enabled reminders. Clear
  it when disabled. Use the title plus a localized date as the fallback,
  with the event name visible even when the editor provides a message.
- Explain that annual recurrence uses the same Gregorian month and day.
  Editors should enter moving religious dates separately each year. Skip
  invalid occurrences such as 29 February in a non-leap year. Respect the
  first stored year. Do not infer times or dates from prose.
- Keep calendar policy in `important-dates`. Extract shared occurrence arithmetic
  from `important-dates.server.ts`. When saving, find the next eligible event
  occurrence even if it is months away. When dispatching, account for events
  **today and tomorrow** in Sarajevo. Use timezone-aware conversion for each
  scheduled instant.
  Subtract one calendar day before assigning 18:00. Do not subtract 24 hours
  from a UTC date. Cover spring and autumn clock changes and the year boundary.
- Save the next due instant with the editor's choice. Never send on save.
  Reject scheduling a new past slot with a helpful field error. Allow unrelated
  edits after a send. Recalculate unclaimed work on changes. Remove future work
  when disabled or deleted. Cancel outstanding deliveries if the source becomes
  invalid or its notification content changes. Do not resend a consumed
  occurrence because of edits.
- For each due row, transactionally compare the expected schedule with the
  current row, record the unique decision, snapshot recipients and advance to
  the next valid year or clear the due instant. If expired, consume the missed
  occurrence without sending. Compute expiry from the scheduled time even if
  processing starts late. Retry only within that hour and bound the push
  provider's TTL to the remaining time.

### 5. Send a banner alert once

- Update the form, desktop and mobile list actions, intent validation and
  `admin.obavijesna-traka.tsx`. Offer **Pošalji obavijest pretplatnicima** only
  when creating an active banner or activating an inactive one that has never
  requested delivery. Start unchecked every time. Show when the send was used.
  Keep today's active banner and all existing banners silent on migration.
- Use explicit activate and deactivate intents in place of inverting a stale
  value. On list activation, show the message and unchecked choice before
  confirming. Preserve quick deactivation. Re-read the current state in the
  transaction. Reject stale activation requests and never carry a send flag
  forward from an inactive save. Use a stable submission identifier for
  create retries so double submission cannot mint two source rows.
- A silent activation leaves the choice available for a future activation.
  Once requested, a later reactivation stays silent even if nobody subscribed.
  Create a new banner for a new alert. Editing text alone stays silent. Keep long
  banners valid, show a shortened notification preview with an ellipsis and
  make the full text available on tap.
- In the same transaction enforce one active banner, cancel pending work for
  replaced or changed banners and enqueue only the qualifying transition.
  After commit invalidate the public cache and kick the existing dispatcher
  immediately. Distinguish queued work from actual device receipt in feedback.
- Remind editors to check for a recent post or another alert about the same
  event. Editors decide whether two distinct items add value. The app prevents
  duplicate sends per source and never guesses from matching titles or dates.

### 6. Wake the existing app without visitor traffic

Keep one Fly Machine, the current sleep setting, SQLite, the existing sender,
request-driven fallback and immediate post and banner dispatch. A sleeping
process cannot run a local timer. Use a small scheduled Cloudflare Worker
solely as a clock. It receives no subscription data, event details, database
access, VAPID keys or Fly deployment credentials. GitHub Actions was considered
but [scheduled jobs can be delayed or dropped](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

1. Add a small independently deployable Worker and configuration under
   `ops/`, with setup, testing, secret rotation and removal instructions.
   [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
   run in UTC. A candidate schedule is `*/5 7,8,16,17 * * *`. Convert the
   scheduled instant to Europe/Sarajevo and call the app only in local hours
   09 and 18. This covers winter and summer with a first attempt at minute
   zero and follow-ups through minute 55. Reject a delayed trigger outside
   its window. Test both offsets. No public Worker HTTP handler is required.
2. Send an empty HTTPS POST to the fixed canonical
   `/resources/web-push/reminders` URL. Disable redirects. Authenticate with
   a dedicated random bearer secret kept in Worker and Fly secret stores.
   Validate configuration in `app/server/env.server.ts`. Refuse unauthenticated
   calls before any work, rate-limit, and never log authorization headers.
   No browser cookies, user-controlled times, content or audience parameters.
   Use a dedicated resource action in `app/routes/` with no-store responses.
   Health and readiness checks stay read-only.
3. The action uses the server clock, claims due dates in order and awaits a
   bounded delivery run before responding. Return an empty success for a
   completed pass including no work, and a retryable failure for an unavailable
   database. Reuse the existing concurrency cap, lease recovery and timeout
   budget. Coalesce overlapping dispatch passes without losing a wake request.
   If a backlog remains, schedule another bounded pass while awake. Follow-up
   requests recover interrupted runs and retries without relying on a visitor.
   Exercise the expected recipient volume against the expiry window.
4. Have ordinary application requests resume due work through the same
   coordinator as a fallback. Compose calendar and Web Push at the route or
   application boundary. Keep the sender independent of calendar form code.
   Revalidate the source on dispatch, limit retries and provider TTL to time
   remaining, and skip overdue rows even after suspension or downtime.
5. Make scheduling opt-in per deployment. Expose the scheduler controls only
   when configured. Keep `WEB_PUSH_ENABLED=false` as the global stop, including
   for scheduled dispatch. Disabling reminders must suppress all entry points,
   including retries. On resumption skip slots missed during an intentional
   pause and retain future schedules. Record the pause interval durably so a
   restart can distinguish a deliberate stop from an ordinary outage.
   Leave existing post-only deployments functional without Cloudflare credentials.
6. Record redacted scheduler successes, failures, last successful check, queue
   delay, cancellations and expired work. Check for missing windows and repeated
   authentication failures. Monitor the [Fly sleep setting](https://fly.io/docs/launch/autostop-autostart/)
   and usage after rollout. Review the invoice at the project's $4.50 threshold.
   Timed wake-ups add runtime even when a window has no due dates.

## Validation and evidence

**Plan review, 2026-12-17.** Inspected the existing migration, Prisma models,
post publication paths, date projection, banner activation, subscription sync,
dispatcher, service worker, Fly configuration and repository test entry points.
No production settings, subscriber records or delivery credentials are needed
for planning. The plan and its index passed `npm run docs:check`.

**Schedule calculation, 2026-12-17.** Simulated the proposed UTC minutes with
Node's `Intl.DateTimeFormat` in Europe/Sarajevo for every day of 2026–2028.
All 1,096 days produced the same local windows, 09:00–09:55 and 18:00–18:55,
at five-minute intervals. This checks the arithmetic only. The deployed timer,
server wake-up and device delivery still need separate tests.

| Verification matrix   | Scenarios to exercise                                                                                                                                                                                                                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database and delivery | Upgrade a populated pre-change database with mixed drafts, legacy skips, unexpired work and old subscriptions. Verify no new sends on upgrade. Exercise all seven nonempty preference combinations, unsubscribe, concurrent claims, stale leases, provider failures, expired endpoints and no subscribers. |
| Browser preferences   | Fresh, existing and rotated subscriptions, old client refresh, editing from another tab, refusal, retry, failed cleanup, iOS installation guidance, all-off and re-enabling. Verify opt-outs survive daily sync and cancel queued retries.                                                                 |
| Posts                 | All five types, switching types, failed validation after unchecking, both draft values, direct publish, list publish, edit, unpublish, republish, delete and global disable.                                                                                                                               |
| Dates                 | Both times, just before due, exactly due, just before expiry and at expiry, DST transitions, 31 December to 1 January, leap day, recurring years, disabling, rescheduling and deletion before and after claim.                                                                                             |
| Banners               | Create active and inactive, form and list activation, double submit, silent then explicit activation, replacement, long text, edits, deletion, deactivation and attempted repeat.                                                                                                                          |
| Scheduler             | No visitor requests, sleeping app, both seasonal offsets, invalid authorization, duplicate and missed triggers, restart after enqueue, backed-up deliveries, timeouts, disabled mode, log redaction and bounded recovery.                                                                                  |
| Worker and navigation | Old and new active workers, all three tap targets, missing content, invalid links and oversized payloads, open and closed windows, offline behavior and the recovery worker.                                                                                                                               |

Run focused checks during development, then the complete suite. Keep verification
workflows separate and use isolated databases. Use controlled clocks, disposable
subscriptions and a fake push transport locally. Test the scheduler code in CI
without real deployment secrets.

```sh
npm run db:generate
npm run test:run
npm run architecture:check
npm run docs:check
npm run test:storybook
npm run test:e2e
npm run test:pwa
npm run agent:verify
```

Extend the existing tests under `tests/unit/web-push/`, `tests/integration/`,
`tests/e2e/` and `tests/e2e/pwa/`. Inspect mobile and desktop in Chrome.
Before release, verify actual receipt and tap behavior on controlled devices
in an isolated deployment, including an installed iPhone PWA. Prove that the
scheduler alone wakes a suspended Machine. Verify one alert after duplicate
requests and none after expiry. Provider acceptance alone cannot prove display.

## Release and recovery

1. Update [Web Push operations](../../design-docs/web-push.md),
   [post behavior](../../product-specs/posts.md), [administration](../../product-specs/administration.md),
   [reliability](../../RELIABILITY.md), [security](../../SECURITY.md) and
   [deployment instructions](../../deploy-your-dzemat.md) with the implementation.
   Document the new configuration without real values. Keep forks usable.
2. Rehearse migration and rollback on a disposable copy before deployment.
   The [debt tracker](../tech-debt-tracker.md) records unverified backup recovery.
   Confirm a recoverable point and a schema-compatible application build before
   the real migration. Do not assume Fly code rollback reverses SQLite changes.
3. After separate deployment authorization, pause outbound sending during the
   migration and worker transition. Avoid publishing while paused since existing
   post skips are permanent. Verify existing decisions, preferences, queue
   deadlines and worker compatibility before enabling new choices. Configure
   the authenticated route before starting the timer. Never send test messages
   to the real audience.
4. On failure stop the scheduled trigger and disable scheduled processing.
   For wider incidents or PWA recovery use the global stop. Keep unsubscribe
   available. Inspect redacted evidence, cancel obsolete work and use a
   compatible build or a forward fix. Never start a post-only binary that
   could ignore preferences or reinterpret the migrated queue. Verify recovery
   with controlled subscribers before resuming. Do not replay missed alerts.

## Local implementation evidence

On 2026-12-17, `npm run agent:verify` passed in 185.9 seconds, including
602 unit and integration tests, 206 Storybook tests, 61 browser tests, 10
production PWA tests, runtime smoke checks, static analysis and documentation
checks. `git diff --check` also passed. Focused Chrome checks caught a clipped
date form and an empty POST represented as a stream. Both paths passed
after fixing form scrolling and reading the first chunk before rejecting a body.

Local tests cover the populated SQLite upgrade, all seven audiences,
retry after a failed mobile save, opt-out during delivery, duplicate wakes,
lost leases, provider errors, annual schedules and both seasonal offsets.
A fresh migration produced an empty Prisma schema diff. A second rehearsal
applied the prior migrations with Prisma, populated the database, deployed
the new migration twice and verified foreign keys, consent, decision counts,
the original lease and a clean schema diff. The local browser suite uses
temporary credentials and a simulated subscription. The delivery suite
simulates provider responses. Neither proves real-device receipt.

An isolated run used two concurrent wakes, a disposable SQLite database,
250 synthetic subscriptions and a simulated 100 ms provider response. The
sender made 250 requests for one decision, with five requests in flight at
most, in 18.8 seconds. This measures the local queue with simulated transport.

Bundled `ops/reminder-clock/worker.ts` with esbuild and replayed the UTC
triggers from `wrangler.toml` for 2026–2028 against a mock HTTP client. All
52,608 triggers yielded exactly 26,304 empty POSTs, twelve in each intended
local window per day. No external requests were made.

### Review corrections, 2026-12-17

A review of the local implementation changed these points before release:

- The reminder clock and processor now live in `app/features/web-push/`.
  They reach important dates only through the named contract
  `app/features/important-dates/reminder-contract.server.ts`, registered in
  [architecture boundaries](../../architecture/boundaries.md#feature-isolation).
  The earlier root-level modules were outside every architecture rule.
- A one-off date reminds once per event day. Its decision key now includes the
  day, so moving the date schedules a new reminder instead of reusing the old
  decision. Annual dates still decide once per event year.
- Saving a date no longer fails silently. With reminders off, a stored choice
  stays and the date can still move. A past event keeps its choice without a
  slot. Only an upcoming event whose chosen slot has passed returns a field
  error.
- Banner alert problems and stale edits return form errors instead of an
  error page.
- Admin options use one framed checkbox pattern, dates and times are shown in
  Bosnian, and the visitor card uses the shared checkbox. New Storybook states
  cover reminder timing, the alert option, an already requested alert and
  errors.

Each corrected bug has a test that failed before the fix: three date-save
cases, two banner-error cases and the one-off date moved to another day. A new
integration test covers the subscription route's three modes. After the
corrections, 614 unit and integration tests and 218 Storybook tests passed.

## Local review on 2026-12-22

The integration with the 12-month homepage calendar replaces the former
New Year exception. The reminder link selects the exact date and opens
the collapsed list when necessary. A stale link selects nothing.

On the local integration with master a4f482e, 735 unit and integration tests,
246 Storybook tests, 10 visual review tests and 12 production PWA tests
passed. Ten additional Google Chrome scenarios covered repeated publication,
stale activations with and without a version, a 500-character banner,
a consumed event, checkbox hit targets, form layouts, preferences and a
reminder link below the first four entries. A replay of 52,608 Worker
triggers over 2026–2028 produced 26,304 simulated requests.

Delivery evidence covers local decisions, simulated transport, cancellation,
expiry, retry and navigation targets. No real subscriber was contacted.

## Open release checks

[TD-011](../tech-debt-tracker.md#td-011-verify-reminder-delivery-on-a-sleeping-deployment)
tracks the isolated deployment, real-device receipt and tap navigation,
wake timing and production-scale throughput. These checks remain open before
enabling scheduled delivery.
