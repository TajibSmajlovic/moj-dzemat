# Tech-Debt Tracker

This file tracks deliberately accepted limitations. Each unresolved item has
one entry with a status, evidence and impact, and a verifiable exit condition.
Keep IDs stable and move an item to the resolved section only when verification
proves its exit condition. Accepted items remain unresolved.

## TD-001: Database backup and restore are not verified

**Status:** Open.

**Evidence and impact:** Production persists SQLite on one Fly volume, but the
repository defines no off-machine backup, retention policy, or restore rehearsal.
A volume failure or destructive mutation can cause unrecoverable content loss.
Backup tooling, scripts, and tests were removed from this branch on 2026-09-27;
implementation is deferred at the user's request.
Since 2026-12-22 the database also holds the history of confirmed project amounts,
which cannot be rebuilt from another source. The owner accepted that risk for the
first release of projects.

**Exit condition:** Document and automate a backup path, define retention,
restore into an isolated database, and record a successful rehearsal.

## TD-002: Runtime coordination assumes one process

**Status:** Accepted at current scale.

**Evidence and impact:** The current deployment uses one Fly Machine. LiteFS
uses a static lease, while rate limits and announcement/contact caches are
process-local. Web Push delivery claims use database leases, but dispatcher
scheduling remains process-local. Adding Machines without coordination can
produce inconsistent limits and stale reads.

The current Fly traffic path bypasses the configured LiteFS proxy. Multi-Machine
operation has not been verified, and enabling a second Machine alone does not
resolve these limitations.

**Exit condition:** Coordinate LiteFS ownership and share or explicitly partition
process-local state before horizontal scaling:

- Select coordinated LiteFS ownership and route writes to the primary.
- Share rate-limit counters across request-serving processes.
- Add cross-process invalidation or remove announcement/contact caches.
- Assign dispatcher ownership and ensure durable push work progresses through
  Machine suspension and primary changes.
- Verify failover, stale-read behavior, limits, and delivery with multiple live
  processes before enabling additional Machines.

## TD-003: Upstream Prisma dependency warnings

**Status:** Waiting for the SQLite adapter to drop `prebuild-install`, reviewed
on 2026-12-23.

**Evidence and impact:** The `npm audit --json` check on 2026-09-14
reported four high-severity entries in `deepmerge-ts`, `mysql2`, `@prisma/config`,
and `prisma`.

Prisma 7.10.1 and the dependency refresh cleared those findings on 2026-11-15.
TD-009 tracks the later `effect` and `mysql2` advisories.

`@prisma/adapter-better-sqlite3` 7.10.1 requires `better-sqlite3@^12.6.0`.
The app uses 12.11.1 through the adapter. This copy alone pulls in the
deprecated `prebuild-install` helper. The direct dependency on 13.2.0
satisfies the Prisma CLI's optional peer. Each copy builds its own native
binding and needs its own install-script approval. Prisma closed the upstream
deprecation report,
[prisma/orm#29588](https://github.com/prisma/orm/issues/29588), before
better-sqlite3 13 was released. The owner keeps the second copy without an
override until the adapter accepts better-sqlite3 13.

**Exit condition:** A stable adapter release accepts better-sqlite3 13, leaving
one better-sqlite3 copy and no prebuild-install, verified with a clean `npm ci`,
`npm audit`, and the database and browser suites.

## TD-007: Upstream tooling security findings

**Status:** Accepted pending stable upstream fixes, reviewed on 2026-12-23.

**Evidence and impact:** Besides the Prisma entries in TD-009, `npm audit --json`
reports four moderate entries from development-tool advisories, including
affected parent packages:

- `postcss-selector-parser` ([GHSA-rj75-hqrm-r3gf](https://github.com/advisories/GHSA-rj75-hqrm-r3gf)
  and [GHSA-67xj-gfww-g738](https://github.com/advisories/GHSA-67xj-gfww-g738)) through Typography.
- minimatch ([GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249),
  [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4), and
  [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w)) through
  Router fs-routes and ESLint.

None of them reaches `npm audit --omit=dev --json`; Typography is a build-only
development dependency. The reviewed callers process repository-controlled files
and patterns, limiting exposure. The owner accepts these findings without
overrides until stable upstream fixes are available. The native-helper install
deprecation in TD-003 remains a separate warning.

**Exit condition:** Stable upstream updates remove the findings without
overrides, verified by a clean `npm ci`, both audit commands, and
`npm run agent:verify`.

## TD-009: Prisma CLI pulls vulnerable effect and mysql2 releases

**Status:** Accepted pending an official Prisma 7 fix for both advisories.
We will stay on Prisma 7 without dependency overrides. Reviewed on 2026-12-23.

**Evidence and impact:** `npm audit --omit=dev --json` reports four high-severity
entries for two advisories. npm counts both affected packages and their parents,
`@prisma/config` and `prisma`.

- `@prisma/config` 7.10.1 pins `effect` 3.20.0. Prisma [merged the update to
  3.22.1](https://github.com/prisma/orm/pull/31127), which fixes
  [ReDoS in Schema.TemplateLiteral](https://github.com/advisories/GHSA-7589-6fvf-x4pw).
  The config package reads the repository's `prisma.config.ts` and its bundle
  does not reference `Schema.TemplateLiteral`.
- `prisma` 7.10.1 pins `mysql2` 3.24.4. Version 3.25.0 fixes
  [SQL injection under NO_BACKSLASH_ESCAPES](https://github.com/advisories/GHSA-f763-mv98-7rv9).
  [prisma/orm#31534](https://github.com/prisma/orm/issues/31534) tracks the
  update for Prisma 7. The app connects only to SQLite.

The production image includes the CLI for `prisma migrate deploy` at startup.
[PR #229](https://github.com/TajibSmajlovic/moj-dzemat/pull/229) proposed
upgrading the CLI to `8.0.0-rc.46` while keeping the client and SQLite adapter
on 7.10.1.
`npm ci` failed because Prisma 8 removed `prisma generate`, which our
`postinstall` script runs. The proposed lockfile cleared both advisories but
introduced [a high-severity finding in `tar` 7.5.24](https://github.com/advisories/GHSA-7c32-79xj-j3jp).

[Prisma 8.0.1](https://github.com/prisma/orm/releases/tag/v8.0.1) still lists
SQLite as Early Access. A separate migration needs to account for
[SQLite date storage as text](https://www.prisma.io/docs/orm/supported-databases#sqlite).
Our [database tests](../../tests/integration/db.server.test.ts) require reading
and writing integer Unix milliseconds.

**Exit condition:** A stable Prisma 7 release brings in `effect` 3.22.1 or later
and `mysql2` 3.25.0 or later without overrides. Verify a clean `npm ci`, confirm
both findings are gone in `npm audit --json` and `npm audit --omit=dev --json`,
and run `npm run agent:verify`.

## TD-010: The browser sometimes stops for seconds during full verification

**Status:** Accepted, reviewed on 2026-12-23. The likely cause is outside this
repository.

**Evidence and impact:** On 2026-12-22, at least 6 of 69 local `agent:verify` runs
failed because a page stopped responding for 5 to 31 seconds. It stopped after a click
on "Odjava" in `tests/e2e/auth.spec.ts`, on `/vodic` in `npm run agent:smoke`, and in
`tests/e2e/announcements.spec.ts`. The same tests pass when repeated, so each failure
costs one more run. None of the nine failed CI runs that day had this cause.

Chromium draws some parts of a page on threads with the lowest priority. The likely
cause is that macOS leaves those threads without processor time while a full
verification keeps the cores busy, and the page waits for them. During an 18-second stop
in smoke, the server still answered health checks, and three of the browser's
lowest-priority threads were ready to run but had used no processor time. A plain text
page without this app also stopped once for 5 seconds on a busy computer. This is not
fully proven, because a separate test program with the same priority never waited longer
than half a second during that run.

To recognize it, open the trace. Requests wait without a response and nothing else
happens for several seconds. Run the failed test alone. If it passes, repeat the full
verification while no other checkout runs one.

**Exit condition:** Review this if it fails CI or fails more than about one in ten local
runs. The first thing to try is starting fewer groups of `agent:verify` at once. Longer
timeouts and retries would only hide it.

## TD-011: Verify reminder delivery on a sleeping deployment

**Status:** Open before enabling reminders.

**Evidence and impact:** PR #206 covers scheduling and delivery with a
simulated provider. A local run cannot prove a wake from sleep, notification
display or tap navigation on an installed device.

**Exit condition:** Follow the [reminder clock checks](../design-docs/web-push.md#optional-reminder-clock)
on an isolated deployment. Record both Sarajevo windows without visitor
traffic, duplicate and expired wakes, delivery under representative load,
and opening a notification with the app open and closed, including an
installed iPhone PWA. Use only controlled subscribers.

## Resolved items

The following items are no longer active debt. TD-004 to TD-006 were verified
on 2026-09-14 and TD-008 on 2026-11-16. Their implementation and regression
evidence are linked below.

| ID     | Concern                                  | Verification evidence                                                                      |
| ------ | ---------------------------------------- | ------------------------------------------------------------------------------------------ |
| TD-004 | Request body limits                      | [Execution plan](completed/2026-09-13-technical-debt.md#td-004-request-body-limits)        |
| TD-005 | Concurrent password resets               | [Execution plan](completed/2026-09-13-technical-debt.md#td-005-concurrent-password-resets) |
| TD-006 | Password byte limits                     | [Execution plan](completed/2026-09-13-technical-debt.md#td-006-password-byte-limits)       |
| TD-008 | Deprecated React Router view transitions | [Browser regression test](../../tests/e2e/public-section-transitions.spec.ts)              |

## Maintenance

Review this tracker when changing dependencies, authentication, request parsing,
storage, deployment topology, or process coordination. `npm run agent:gc`
validates links and active-plan freshness but does not automatically rewrite this
tracker.
