# Contributing

Thanks for helping improve Moj Džemat. This project is a lightweight community
publishing app with public posts and Q&A, admin-managed important dates and
announcements, password-reset authentication, SQLite/Prisma storage, image
processing, and Fly.io deployment.

## Before You Start

- For bugs, feature ideas, or general tasks, open the matching GitHub issue template.
- For security problems, do not open a public issue with exploit details. Follow
  [.github/SECURITY.md](.github/SECURITY.md).
- Keep changes focused. One issue should usually map to one branch and one pull request.
- Do not commit secrets, `.env` files, database files, session cookies, reset
  links, API keys, or production data.

## Detailed guides

| Guide                                                      | Use it for                                                                                 |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [Local development](docs/development/local-development.md) | Environment variables, database commands, dependency updates, and development-only routes. |
| [Testing and verification](docs/development/testing.md)    | Test selection, fixtures, Git hooks, parallel checks, and failure artifacts.               |
| [Agent runtime](docs/development/agent-runtime.md)         | Isolated servers, logs, browser inspection, and troubleshooting.                           |

## Local Setup

Use Node `24.x` (`.nvmrc` is included), plus npm `11.18.0`.
You do not need Docker, Postgres, Redis, or an external email service for the
first local boot.

Native dependencies are built for the Node version that installed them, so the
repository enforces `engines.node` from `package.json`. `.npmrc` makes `npm ci`
refuse another version, and the verification, agent runtime, and browser test
scripts stop before doing any work. Run `nvm use` in each new shell, including
agent shells that do not load `.nvmrc` automatically.

Switching branches can leave a checkout with another branch's dependencies or
Prisma client. The same scripts stop with a request to run `npm ci` when installed
packages differ from `package-lock.json`, and generate the Prisma client again
when `prisma/schema.prisma` has changed.

If you use `nvm`:

```bash
nvm use
```

Then boot the app:

```bash
npm ci
npm run setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

`npm run setup` creates `.env` from `.env.example` when it is missing, generates
Prisma client code and React Router types, applies committed migrations, and
seeds admins. Every step is safe to repeat, so rerun it after pulling new
migrations and once in every new worktree. Worktrees that Claude Code creates also receive the
main checkout's `.env` through [`.worktreeinclude`](.worktreeinclude).

Before running with your own settings, review the
[environment reference](docs/development/local-development.md#environment),
including local secrets and email configuration.

## First Admin Login

Admin bootstrap is easy to miss if you are new to the project:

1. Set `ADMIN_SEED_EMAILS` in `.env` before the first seed on an empty database.
   If setup already ran with the example addresses, use the local dev inbox to
   sign in as a seeded administrator and invite your address.
2. Run `npm run db:seed`.
3. Open `/zaboravljena-lozinka` and submit that email address.
4. In development and tests, the app captures the email in memory even if `RESEND_API_KEY` is set.
5. If `ENABLE_TEST_ROUTES="true"`, open `/dev/last-email`, click the reset link, and choose your password.
6. After setting the password, the app signs you in and redirects you to `/admin/objave`.

Important details:

- seeded admins are created without passwords by design
- there is no public signup flow
- later seeds preserve all role changes and suspensions. Manage users through
  `/admin/korisnici` and roles through `/admin/uloge`. See the
  [access rules](docs/SECURITY.md#authentication-and-authorization).

## Common Commands

| Command               | What it does                                                     |
| --------------------- | ---------------------------------------------------------------- |
| `npm run setup`       | Prepares `.env`, generated code, and the local database.         |
| `npm run dev`         | Starts the local SSR dev server.                                 |
| `npm run build`       | Builds the production app and Storybook catalogue.               |
| `npm run start`       | Starts the production build.                                     |
| `npm run agent:start` | Starts an isolated app for browser inspection.                   |
| `npm run storybook`   | Starts the component catalogue on port 6006.                     |
| `npm run check`       | Checks documentation, architecture, types, lint, and formatting. |
| `npm run test:run`    | Runs unit and integration tests once.                            |
| `npm run pwa:icons`   | Regenerates the committed icons from the logo artwork.           |

## Verification

| When                       | Command                | Coverage                                                                                       |
| -------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------- |
| Pre-commit                 | `npm run check:staged` | Staged formatting and lint, plus repository documentation and architecture.                    |
| Pre-push                   | `npm run check:push`   | Full static checks, Knip, and unit/integration tests.                                          |
| Before an agent opens a PR | `npm run agent:verify` | Pre-push checks, Storybook, runtime smoke, E2E, and production PWA tests, running in parallel. |

Use focused checks while iterating. Run one verification workflow at a time per
checkout; use separate worktrees for simultaneous workflows. The
[testing guide](docs/development/testing.md) explains which tests to run,
how parallel verification isolates its work, and where failures retain evidence.

## Branches

Branch from `master` unless there is a clear reason not to. Use
`<type>/<short-description>`, and put the issue number first when the work has
an issue: `<type>/<issue-id>_<short-description>`. For example:

```text
feat/post-templates
chore/plan-lifecycle
fix/124_prevent-empty-image-upload
```

Common types are `feat`, `fix`, `chore`, `docs`, `test`, `refactor`, and `ci`.
A worktree created by an agent app starts on a generated branch name; rename
that branch with `git branch -m <type>/<short-description>` instead of creating
a second branch.

## Development Guidelines

- Follow the existing React Router, Prisma, Tailwind, and feature-folder patterns.
- Keep request coordination in route files. Put reusable domain logic in
  `app/features/*`, shared server utilities in `app/server`, and reusable
  helpers in `app/lib`.
- Use existing UI primitives and app conventions before adding new abstractions.
- Validate form data with the existing Conform and Zod patterns.
- Treat auth, password reset, sessions, anonymous Q&A submissions, image
  uploads, and admin routes as security-sensitive.
- Keep public pages accessible, responsive, and SEO-friendly.
- Add migrations for schema changes and keep seeds idempotent.
- Avoid broad refactors inside feature or bug-fix PRs.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the system map and
[dependency boundaries](docs/architecture/boundaries.md) before changing imports
between features and shared code.

## Component catalogue

Run `npm run storybook` locally. Production builds serve the catalogue at
`/storybook/`; its public URL after deployment is
[mojdzematdonjemostre.ba/storybook/](https://mojdzematdonjemostre.ba/storybook/).
Add stories for new reusable UI and meaningful states. The
[authoring guide](stories/README.md) covers fixtures, providers, builds, hosting,
and verification; update [component coverage](stories/coverage.md) when adding stories.

## Pull Requests

Before suggesting, drafting, or editing a PR description, open the
[pull request description template](.github/pull_request_template.md). Keep every
section and field, report actual verification results, and mark checks that were
not run as such and fields that do not apply as N/A. This applies even when no PR
will be opened.

Before opening a PR:

- make sure the branch is focused and up to date with `master`
- describe intended visual changes; attach screenshots or recordings only for
  what the [visual review](stories/README.md#review-visual-changes) does not capture
- call out new dependencies, migrations, environment variables, seed changes,
  deploy steps, and rollback notes
- update the [tech-debt tracker](docs/exec-plans/tech-debt-tracker.md#maintenance)
  when the change touches an area its Maintenance section lists, such as dependencies
- explain skipped checks or known caveats
- verify production-only safety for auth, email, test routes, rate limiting, and secrets

An agent runs the [full verification](docs/development/testing.md#full-verification)
before opening the pull request. If a check cannot run, record the exact skipped
command and reason in the pull request. CI does not replace missing local verification evidence.

## Commit Hygiene

- Keep commits understandable and scoped.
- Do not mix unrelated cleanup with behavior changes.
- Do not commit generated local data, logs, uploaded test images, `.env`, or SQLite database files.
- If you change dependencies, commit the updated lockfile.

## Security and Privacy

Be extra careful with:

- admin emails and seeded users
- password reset links and tokens
- session cookies
- uploaded images and image metadata
- logs from production or preview deployments
- Fly.io, Resend, GitHub, analytics, and application secrets
- public exposure of draft or otherwise unpublished content

When in doubt, remove private data from screenshots, logs, and reproduction steps before sharing them.
