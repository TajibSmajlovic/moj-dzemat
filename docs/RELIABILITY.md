# Reliability

Moj Džemat runs as one Fly.io Machine with one Node.js process and one SQLite
database mounted through LiteFS. This is a deliberate low-complexity topology,
not a horizontally scalable design.

## Runtime topology

```text
Fly proxy
  -> Express on port 3000 and React Router
  -> Prisma with better-sqlite3
  -> SQLite /litefs/data.db through the LiteFS FUSE mount
  -> Fly volume at /var/lib/litefs
```

`fly.toml` routes HTTP traffic directly to Express. The LiteFS HTTP proxy is
configured on port 20203 but is not in that traffic path. Fly may suspend the
Machine when idle and resume it on a request; no Machine is configured to stay
running continuously.

The static LiteFS lease, process-local caches and rate limits, and in-process
Web Push dispatcher all assume a single application process. Before adding a
second Machine or region, replace or coordinate those state owners.

## Startup and shutdown

Production startup is intentionally fail-fast:

1. LiteFS mounts the database filesystem.
2. `start.sh` applies committed Prisma migrations.
3. The seed initializes administrator access once and synchronizes the reminder clock.
4. Node starts the built Express server.
5. Invalid environment configuration or missing build output stops startup.

Express handles `SIGTERM` and `SIGINT`, stops accepting new requests, logs the
shutdown result, and exits. Fly allows 30 seconds before forced termination.

## Staff access upgrade

1. Before upgrading, verify a restorable SQLite backup. Privately compare current
   user addresses with `ADMIN_SEED_EMAILS`, including any addresses that would
   be newly created or lose access. Confirm control of at least one configured
   mailbox, the production sender in Resend and a working password reset.
2. Stop serving the old release before admitting delegated accounts. Migration
   signs everyone out, disables existing accounts and installs three editable
   roles. It keeps passwords, posts and funding history. Old reset links expire
   at cutover. The first seed enables only configured addresses. A missing or
   invalid list or zero matches on a populated database stops initialization.
   Correct the configuration and rerun the seed. A fresh empty database without
   a list defers initialization until addresses are supplied.
3. Check the counts in the seed log and sign in as a configured administrator.
   Check **Korisnici** for unexpected users, **Uloge** for the initial roles and
   send a test invitation to a controlled mailbox before inviting the team.
   The protected role marks completed initialization. A restart or seed rerun
   cannot change any subsequent access decision.
4. For recovery, use password reset for an enabled administrator, or have another
   administrator restore the account and promote it after activation. If no
   administrator can regain access, keep the site offline and restore a verified
   backup or correct access under controlled database maintenance. Never serve an
   older release against a database containing delegated accounts. That release
   trusts every signed-in account as an administrator.

## Health and traffic

- `/resources/healthcheck` is a shallow liveness probe for Express.
- `/resources/readiness` runs `SELECT 1` and returns `503` when the database is
  unavailable. Fly routes traffic using this readiness check.
- Both probes disable caching. Routine probe requests are excluded from normal
  completion logs to reduce noise.
- Production redirects non-canonical hosts with `308` while leaving health
  checks reachable.

Do not replace readiness with a process-only check. The application cannot serve
correct content when SQLite is unavailable.

## Failure isolation and recovery

- A failed post media write rolls back the full Prisma transaction.
- Post publication commits independently of Web Push delivery. Durable
  notification and delivery rows drive bounded retries without rolling back a
  published post.
- The optional Cloudflare timer wakes the same Fly Machine during the 09:00
  and 18:00 Sarajevo hours. Monitor the last successful wake and check
  failed triggers. Missed reminders expire after an hour. Visitors resume
  due work as a fallback. Keep Fly auto-stop enabled. The steps are drawn in
  [How a reminder is sent](design-docs/web-push.md#how-a-reminder-is-sent).
- Web Push can be paused with `WEB_PUSH_ENABLED=false`; retry, rotation, and
  incident procedures live in [the Web Push guide](design-docs/web-push.md).
- The service worker is an optional enhancement. Normal routing remains
  network-first, and the dedicated cleanup-worker procedure lives in
  [the PWA recovery guide](design-docs/pwa-runtime-and-recovery.md).
- A release from before events became a post type fails on the homepage while the
  database has one. Before going back to such a release, run
  `UPDATE Post SET type = 'obavijest' WHERE type = 'dogadjaj';`. Events then show
  as announcements with their dates. That release has no sign-up page and does not
  delete old sign-ups.
- Agent runtimes own separate ports (including Vite WebSocket connections),
  SQLite files, Vite caches, logs, and manifests. E2E runs own separate ports, SQLite files, and test-output
  directories, so neither mutates the normal developer database.

An agent startup writes its manifest before waiting for health and database
readiness, then marks it ready. Startup cancellation or failure stops the owned
child before removing state; failed cleanup retains evidence. The readiness
deadline defaults to 120 seconds and can be set with `--timeout-ms`. The
`agent:smoke` command exercises cold browser interactions, concurrent runtime
isolation, request-log redaction, and interrupted/failed startup cleanup. See
[the agent runtime guide](development/agent-runtime.md) for commands and artifacts.

## Observability

Pino emits structured JSON with request ids, operation ids, status, duration,
and explicit startup, shutdown, publication, delivery, and failure events.
Sensitive fields are centrally redacted. The isolated agent runtime writes an
NDJSON log and `npm run agent:logs` filters the exact run or request.

There are no application metrics, traces, formal service-level objectives, or
automated alert policies today. Add them when production evidence shows which
signals and thresholds are actionable, not as speculative infrastructure.

## Data durability

Prisma migrations and `prisma/schema.prisma` own database evolution. Production
uses a persistent Fly volume through LiteFS. A volume is not a complete backup
strategy: the repository currently has no verified backup, off-machine
retention, or restore rehearsal. Treat changes that can corrupt or delete
content as high risk until that gap is closed in
[the tech-debt tracker](exec-plans/tech-debt-tracker.md).

## Dependabot npm merges

The [merge workflow](../.github/workflows/dependabot.yml) runs after successful
Dependabot npm or `master` CI, on manual dispatch and hourly to catch late checks.
It reads GitHub metadata using scripts from `master`. It never runs PR code.
It processes open npm updates oldest first, including security fixes and any
majors that [Dependabot](../.github/dependabot.yml) opens. Existing major-version
exclusions still apply. Version updates open once a release is seven days old;
security fixes do not wait. Feature PRs, GitHub Actions updates, human edits,
conflicts and unresolved reviews need manual review.

The [decision rules](../scripts/dependabot/decision.jq) need the required check
`CI passed`, which succeeds only when every CI job did, on the current commit.
Optional checks must succeed or report neutral.
The only allowed skip is the optional **Update the PR comment** job in the
visual review workflow, which excludes Dependabot. Failed, pending and
rule-blocked PRs stay open while the workflow looks for another eligible PR.

Each run updates or merges at most one branch. If a passing PR is behind,
the App merges `master` into it and the workflow waits for fresh CI. GitHub
Actions submits the required approval for the tested commit. The App merges
that exact commit only when GitHub reports `CLEAN`. These separate identities
keep the latest-push approval rule in force and let branch updates and merges
[trigger CI](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow).

### Required GitHub settings

Automatic merging is on, and a merge can lead to a production deployment after
`master` CI passes. It depends on these settings:

- **[Actions](https://github.com/TajibSmajlovic/moj-dzemat/settings/actions):**
  workflow permissions stay read-only, with **Allow GitHub Actions to create and
  approve pull requests** enabled.
- **[Master ruleset](https://github.com/TajibSmajlovic/moj-dzemat/settings/rules/15467089):**
  one approval, latest-push approval, `CI passed` as the strict required check and
  an empty bypass list. Merge commits stay enabled. The workflow calls the merge API
  directly, so it needs no per-PR auto-merge setting.
- **[GitHub App](https://github.com/settings/apps):** private and installed only on
  this repository, with read and write access to **Contents** and **Pull requests**.
- **[`dependabot` environment](https://github.com/TajibSmajlovic/moj-dzemat/settings/environments):**
  open only to the `master` branch, with no required reviewers so runs start on
  their own. Its `DEPENDABOT_APP_PRIVATE_KEY` secret holds the App's full PEM key.
  Keep the key out of the repository, logs and chat.
- **[`DEPENDABOT_APP_CLIENT_ID` variable](https://github.com/TajibSmajlovic/moj-dzemat/settings/variables/actions):**
  the App's Client ID, not its numeric App ID. The job runs only while this
  repository variable is set.

After changing the scripts, run `bash tests/dependabot.sh` offline. With Bash, jq
and an authenticated GitHub CLI, `bash scripts/dependabot/run.sh --dry-run`
previews open PRs without writing to GitHub. Set `APP_SLUG` to the slug from the
App's public URL when previewing branches the App has already updated.

### Verify or pause

Open [Merge Dependabot npm updates](https://github.com/TajibSmajlovic/moj-dzemat/actions/workflows/dependabot.yml)
and choose **Run workflow** on `master` to start a **live** run, or wait for the
next trigger. Check the run log for the PR number, commit and decision. On the
first stale PR, confirm `update` starts fresh CI. On the first passing PR, check
that GitHub Actions approved the tested commit, the App merged it, and CI ran on
the new `master` commit. A run with no eligible PRs cannot verify write access.

To pause, remove `DEPENDABOT_APP_CLIENT_ID` from repository variables and
cancel any queued or running merge jobs. Keep branch protections enabled.

## Operational validation

Before a normal deployment:

1. Confirm that CI passed on the `master` commit you deploy. The change had its
   [full verification](development/testing.md#full-verification) before its pull
   request opened.
2. Review schema migrations, environment changes, and rollback implications.
3. Follow the PWA checklist when service-worker or offline behavior changed.
4. Follow the Web Push rollout checklist when notification behavior or keys
   changed.
5. After deployment, confirm readiness and one representative public read.

Deployment and external configuration changes require explicit user approval.
Local maintenance remains report-only through `npm run agent:gc`.
