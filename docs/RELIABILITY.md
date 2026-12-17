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
3. The idempotent seed ensures configured admin accounts exist.
4. Node starts the built Express server.
5. Invalid environment configuration or missing build output stops startup.

Express handles `SIGTERM` and `SIGINT`, stops accepting new requests, logs the
shutdown result, and exits. Fly allows 30 seconds before forced termination.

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
  due work as a fallback. Keep Fly auto-stop enabled.
- Web Push can be paused with `WEB_PUSH_ENABLED=false`; retry, rotation, and
  incident procedures live in [the Web Push guide](design-docs/web-push.md).
- The service worker is an optional enhancement. Normal routing remains
  network-first, and the dedicated cleanup-worker procedure lives in
  [the PWA recovery guide](design-docs/pwa-runtime-and-recovery.md).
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
exclusions still apply. Feature PRs, GitHub Actions updates, human edits,
conflicts and unresolved reviews need manual review.

The [decision rules](../scripts/dependabot/decision.jq) require all four CI jobs
to succeed on the current commit. Optional checks must succeed or report neutral.
The only allowed skip is the optional **Update the PR comment** job in the
visual review workflow, which excludes Dependabot. Failed, pending and
rule-blocked PRs stay open while the workflow looks for another eligible PR.

Each run updates or merges at most one branch. If a passing PR is behind,
the App merges `master` into it and the workflow waits for fresh CI. GitHub
Actions submits the required approval for the tested commit. The App merges
that exact commit only when GitHub reports `CLEAN`. These separate identities
keep the latest-push approval rule in force and let branch updates and merges
[trigger CI](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow).

### Activate on GitHub

**Leave `DEPENDABOT_APP_CLIENT_ID` unset until the last step.** Adding it enables
automatic approval and merging of existing and future eligible PRs. A merge can
lead to a production deployment after `master` CI passes.

1. **Land the workflow through a normal PR.** Create a branch from the current
   checkout, stage and commit the automation, bring the branch up to date with
   `origin/master`, push it and open a PR targeting `master`. Review and merge it
   manually. Wait for `master` CI to pass.
2. **Check repository settings.** In [Actions settings](https://github.com/TajibSmajlovic/moj-dzemat/settings/actions)
   under **Workflow permissions**, keep **Read repository contents and packages
   permissions** and enable **Allow GitHub Actions to create and approve pull requests**.
   Keep the [master ruleset](https://github.com/TajibSmajlovic/moj-dzemat/settings/rules/15467089)
   active with one approval, latest-push approval, strict required checks and an
   empty bypass list. Keep merge commits enabled. The workflow calls the merge
   API directly, so it needs no per-PR auto-merge setting.
3. **Register a private App.** Open [New GitHub App](https://github.com/settings/apps/new)
   under your personal account. Choose a unique name and use
   `https://github.com/TajibSmajlovic/moj-dzemat` as the homepage. Leave callback
   and setup URLs blank, leave user authorization off and clear **Active** under
   **Webhook**. Under **Repository permissions**, set **Contents** and
   **Pull requests** to **Read and write**. Keep the automatic **Metadata**
   read permission and leave other permissions at their defaults. Select
   **Only on this account** and click **Create GitHub App**.
4. **Install and identify the App.** Copy the **Client ID** from the App's
   **General** page. The numeric App ID and OAuth client secret are different
   values. Choose **Install App**, select the personal account, choose **Only
   select repositories**, select only `moj-dzemat` and click **Install**.
5. **Restrict the key to master.** In [repository environments](https://github.com/TajibSmajlovic/moj-dzemat/settings/environments),
   create an environment named `dependabot`. Under **Deployment branches and tags**
   choose **Selected branches and tags**, then **Add deployment branch or tag rule**.
   Select **Branch**, enter `master` and save. Leave required environment reviewers
   off so each run can start automatically.
6. **Add the key.** Return to [GitHub Apps](https://github.com/settings/apps),
   edit the App and choose **Generate a private key**. In the `dependabot`
   environment, click **Add environment secret**. Name it
   `DEPENDABOT_APP_PRIVATE_KEY` and paste the full downloaded PEM file, including
   the header, footer and line breaks. Keep the key out of the repository, logs
   and chat. Store any retained copy in a secure vault.
7. **Preview, then enable.** Run `bash tests/dependabot.sh` offline. With Bash,
   jq and an authenticated GitHub CLI, run `bash scripts/dependabot/run.sh --dry-run`
   to preview open PRs without writing to GitHub. Set `APP_SLUG` to the slug
   from the App's public URL when previewing branches already updated by the App.
   In [Actions variables](https://github.com/TajibSmajlovic/moj-dzemat/settings/variables/actions),
   choose **New repository variable**, enter `DEPENDABOT_APP_CLIENT_ID`, paste
   the Client ID and click **Add variable**. The job checks this repository
   variable before it enters the environment.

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

1. Run `npm run agent:verify`.
2. Review schema migrations, environment changes, and rollback implications.
3. Follow the PWA checklist when service-worker or offline behavior changed.
4. Follow the Web Push rollout checklist when notification behavior or keys
   changed.
5. After deployment, confirm readiness and one representative public read.

Deployment and external configuration changes require explicit user approval.
Local maintenance remains report-only through `npm run agent:gc`.
