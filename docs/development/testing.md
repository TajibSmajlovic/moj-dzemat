# Testing and verification

Use focused checks while iterating, then verify the complete change before
opening a pull request. Contribution and review expectations live in
[CONTRIBUTING.md](../../CONTRIBUTING.md#pull-requests).

## Choosing tests

Choose tests based on the risk of the change:

- Unit tests for pure helpers, formatting, validation, security checks, and small business rules.
- Integration tests for Prisma, server actions, auth behavior, post visibility,
  and database-backed flows.
- Storybook tests for a component's states, and for its layout and sizes when they matter.
- Playwright e2e tests only for what needs a browser and a running site, such as publishing
  a post or reading without JavaScript. Each one must
  [earn its place](#write-a-test-that-passes-every-time).

Run `npm run test:e2e` for UI, routing, auth, editor, upload, or admin workflow changes.
Run `npm run test:pwa` for changes to the manifest, service worker, offline
shell, post snapshots, PWA build pipeline, production PWA asset serving, or page
and file request limits.
Run `npm run test:storybook` for reusable UI and story changes; follow the
[Storybook authoring guide](../../stories/README.md) for fixtures and providers.

For local verification before opening a PR:

```bash
npm run check:push
npm run build
```

An agent runs the [full verification](#full-verification) instead. It includes the
browser suites and a production build.

The last CI job, `CI passed`, succeeds only when every other CI job did. It is the
only check that a merge into `master` requires, so add each new job in
[ci.yml](../../.github/workflows/ci.yml) to its `needs`.

CI splits the E2E suite into three parts that run at the same time, each with its own
server and database, so a test must not count on data from another spec file. To repeat
one part locally, run `npm run test:e2e -- --shard=2/3`.

CI also runs the unit and integration suites with the
[minimal džemat config](../../tests/fixtures/minimal-dzemat.config.ts), because a
[fork](../deploy-your-dzemat.md) deploys only after its own CI passes. Of the browser
tests, only those tagged `@dzemat-config` run with it. Add the tag to a test or a
`test.describe` when the page it opens depends on the config. Read the name, map, and
social links from `app/lib/` in tests instead of assuming this repository's džemat.

## Static checks and Git hooks

- Pre-commit runs `npm run check:staged`: ESLint and Prettier inspect staged file
  contents without modifying files, stashing changes, or updating the index.
  They use the checkout's configuration and dependencies. TypeScript files also
  trigger route type generation before typed lint. Documentation and architecture
  checks still inspect the full working tree.
- Pre-push runs `npm run check:push`: full repository formatting, lint, type,
  documentation, architecture, unused-code, and unit/integration checks. Storybook,
  runtime smoke, E2E, and production PWA checks run in `npm run agent:verify` and CI.
- `npm run check`, `npm run check:push`, and `npm run typecheck` generate route types
  first, then run at most two check processes at once. Individual test tools retain
  their own worker settings. A failure stops queued checks and waits for active
  checks to finish; cancellation stops the processes owned by the check runner.

Useful focused checks:

| Command                      | What it checks                                                                |
| ---------------------------- | ----------------------------------------------------------------------------- |
| `npm run check`              | Documentation, architecture, types, ESLint, and Prettier.                     |
| `npm run typecheck`          | TypeScript projects after route type generation.                              |
| `npm run knip`               | Unused files, exports, and dependencies.                                      |
| `npm run architecture:check` | Dependency boundaries, using the TypeScript parser.                           |
| `npm run docs:check`         | Local documentation links, anchors, reachability, and documented npm scripts. |

## Full verification

```bash
npm run agent:verify
```

Run it once per pull request, right before opening it, or when the user asks for it.
It keeps every processor core busy for three to four minutes, which slows down work
in other worktrees.

- **Markdown only:** skip it when the pull request changes nothing but Markdown files.
  The pre-push hook checks those.
- **While working:** run focused checks for what changed, including the affected E2E
  spec or stories.
- **After a failure:** fix the cause, then rerun only the failed groups and the
  focused tests for the fix. Each group has the name of its npm script, such as
  `npm run test:pwa`.
- **After the pull request is open:** run focused checks for each follow-up. The
  pre-push hook and CI cover the rest. Offer a full run when a follow-up adds or
  reworks a user flow.
- **When reporting finished work:** say if the full verification has not run.

After preparing temporary source copies, this starts six groups together:
`check:push`, Storybook interaction/accessibility tests, visual review tool
tests, runtime smoke, E2E, and production PWA tests. E2E and PWA each build their own application while the other
groups run. No group waits for static checks to pass before starting.

Static/unit/integration checks, E2E, and PWA run in separate temporary copies of
the current working files, including staged, unstaged, and non-ignored untracked
changes. Generated Prisma code and local `.env` files are copied too; local
databases and previous build output are excluded. Installed dependencies are
linked, while build output, route types, caches, and test databases remain separate.
Storybook tests stay in the checkout. Runtime smoke starts one server there and
one in a temporary copy next to the main checkout, so React Router type generation
cannot race between them; both servers still start and run concurrently. The copy
stays outside ignored directories and includes local copies of the `@react-router`
packages so Vite can serve their client entry with its default filesystem rules.
Other dependencies remain linked. CI logs stay in `test-results/agent`.

The command waits for every started group and fails if any group fails. It prints
one line per group. For a failed group it adds the end of the output, and the last
lines name every group that failed. Run it without redirecting or piping its output:
each group's full log is in `test-results/verify/logs/`, which every run replaces. On
cancellation, browser tools and runtime smoke finish shutting down their owned
servers before the temporary source copies are removed. Failed browser runs print
their evidence locations; reports written inside a temporary copy are preserved
under `test-results/verify/`. The source copies, including their `.env` files, are
removed on both success and failure.

Run one verification workflow at a time per checkout. `agent:verify` isolates its
groups for concurrent execution. Individually invoked commands still share
generated types and `build/`. Use separate worktrees for simultaneous
verification workflows. ESLint, Prettier, Tailwind, and the Vite watcher skip
worktrees nested under `.claude/worktrees/`, so checks in the main checkout cover
only its own branch.

## Test commands

| Command                                   | What it does                                                        |
| ----------------------------------------- | ------------------------------------------------------------------- |
| `npm run test:run`                        | Runs the Vitest suite once (unit + integration).                    |
| `npm test -- --run --project unit`        | Runs only unit tests.                                               |
| `npm test -- --run --project integration` | Runs only integration tests.                                        |
| `npm run test:cov`                        | Runs Vitest with coverage.                                          |
| `npm run test:e2e`                        | Runs Playwright end-to-end tests.                                   |
| `npm run test:e2e:ui`                     | Runs Playwright in headed mode.                                     |
| `npm run test:pwa`                        | Runs the isolated production PWA browser suite.                     |
| `npm run test:storybook`                  | Runs Storybook interaction and accessibility checks in both themes. |
| `npm run test:visual-review`              | Checks the pull request screenshot comparison tool.                 |

## Test layout and fixtures

Keep new tests under `tests/unit`, `tests/integration`, or `tests/e2e` unless
there is a strong reason to colocate a tiny file-specific unit test next to
source code. Group related unit and integration tests in a shallow domain
subfolder such as `tests/unit/pwa` or `tests/integration/pwa`; keep one-off
shared tests at the existing directory root.

Unit and integration tests run through Vitest projects in the Node environment.
A unit test that needs `window`, `document`, or other DOM globals starts with
`// @vitest-environment happy-dom`. A test in which no assertion runs fails.

Integration test files run in parallel. Each run migrates a temporary SQLite
database once, and every test file works on its own copy, so runs, worktrees, and
branches do not affect each other. Tables are emptied after each test.

Use the existing helpers:

- `tests/factories.ts` for database rows when a factory exists.
- `tests/helpers/route.ts` to call loaders and actions, and
  `tests/helpers/action-result.ts` for `data()`/`Response` assertions.
- `tests/helpers/auth.ts` to create an admin session.

E2E fixture definitions are aggregated by `tests/e2e/fixtures/index.ts`.
Global setup reuses shared factories, then seeds a deterministic admin, posts
across all public post types, Q&A rows, one announcement, and important dates.

## Browser tests

Before your first e2e run, install the Playwright browser once:

```bash
npx playwright install chromium
```

On a bare Linux machine you may need:

```bash
npx playwright install --with-deps chromium
```

`npm run test:e2e` builds the application, creates a dynamic loopback port and
temporary SQLite database, seeds all browser fixtures, and refuses to reuse an
existing server. Successful runs remove temporary state; failed local runs print
the retained artifact path for diagnosis.
It serves the built artifact under `NODE_ENV=test` and enables
`ENABLE_TEST_ROUTES`, `HONEYPOT_SKIP_MIN_AGE`, and `DISABLE_RATE_LIMITING`.
The main suite blocks service workers; `tests/e2e/pwa` owns that behavior.
This suite omits the static Storybook build; `npm run test:storybook` checks
stories directly and `npm run test:pwa` builds and verifies the deployed catalogue.

`npm run test:pwa` builds the production application, applies migrations to a
temporary SQLite database, seeds deterministic published posts, and runs the
focused Chromium suite in `tests/e2e/pwa` against `npm start`. It uses
production-safe runtime flags. Successful runs remove temporary state; failed
local runs retain it and print its path for diagnosis, just like the main E2E runner.

### Write a test that passes every time

A failed browser test on `master` blocks the deployment, so every E2E test must
earn its place.

- Test here only what needs a browser: a complete user journey, focus, gestures,
  animation, or behavior without JavaScript. Test validation, permissions,
  filters, and pagination through the loader or action in `tests/integration`,
  and a component's states, layout, and sizes in Storybook.
- Import `test` from `tests/e2e/utils/test`. Its `goto` and `reload` finish once
  the page responds to clicks. ESLint rejects Playwright's own `test` in specs.
- After a click that opens another page, wait for something that only the new page
  shows, such as its heading. Text that both pages share can match the old page.
- Measure only what has stopped moving. Buttons animate their size, so a page that
  ends up too wide still fits for a moment. `expectNoHorizontalOverflow` waits for that.
- Linux keeps about 20 px beside the page for scrollbars, and phones keep none. Both suites
  keep that room on macOS too, so a page is as wide on a Mac as on GitHub. Check whether a
  page fits only with `expectNoHorizontalOverflow`, which leaves that room out.
- A click on a covered button waits without a word until the button is free, so a test can
  pass here and time out on GitHub. When a change makes a test seconds slower, open its
  trace (`--trace on`), look for "intercepts pointer events", and move what covers the
  button. Do not wait in the test for it to disappear: the visitor cannot press it either.
- Do not count on other sites. Both suites hide them from the browser, so Google Maps
  and YouTube never load. Give a test that needs one a stand-in with `page.route`.

Playwright fails the E2E and PWA suites if a test passes only on retry, both
locally and in CI. Local runs default to zero retries, and CI retries each failed
test once. Every failed attempt keeps a trace. Open it with
`npx playwright show-trace <trace.zip>` to see the requests, console, and page at
each step.

A test that fails only sometimes usually acts before the page is ready. Slow the
browser down to make it fail every time, then fix the cause:

```bash
E2E_CPU_SLOWDOWN=6 npm run test:e2e -- tests/e2e/editor-navigation.spec.ts -g "an empty video row"
```

Running the command again uses a new temporary directory and does not clean a previous
failed run. Preserve useful evidence, then remove only that run's exact retained
directory after confirming its processes have stopped. These test directories
have no agent runtime manifest; `npm run agent:stop` is for `agent:start` runs.

`npm run dev` and `npm run agent:start` use the Vite dev server; its on-demand
dependencies are scanned up front. `npm run agent:smoke` verifies cold public and
editor interactions without recovery reloads. Built-server tests do not cover
Vite optimization. Follow [runtime inspection and troubleshooting](agent-runtime.md#runtime-inspection-and-troubleshooting)
for manual browser checks and [runtime smoke tests](agent-runtime.md#runtime-smoke-test)
for their coverage and artifacts.
