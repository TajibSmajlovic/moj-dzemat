# Moj Džemat

`Moj Džemat` is a lightweight community publishing app for Bosnian-Herzegovinian
džemats.

<a href="https://mojdzematdonjemostre.ba/">
  <picture>
    <source media="(max-width: 640px)" srcset="docs/images/readme-hero-mobile.png" />
    <img src="docs/images/readme-hero.png" alt="Moj Džemat public posts on desktop, the post editor on a tablet, and the mobile homepage with bottom navigation" />
  </picture>
</a>

[Visit the live app](https://mojdzematdonjemostre.ba/).

It has two main surfaces:

- a public website for posts, projects, guides, answered questions, prayer times in the
  mosque, upcoming community dates, and džemat contact details
- an admin area for publishing posts, projects and guides, answering questions, managing
  prayer times, important dates, contact info, and controlling the site-wide announcement banner

The public site is installable as a Progressive Web App. It can retain
text-only snapshots of the 20 most recently viewed published posts for offline
reading; images and videos remain online-only.

Visitors can optionally subscribe to anonymous Web Push notifications and choose
between obituaries, news, event reminders and urgent messages, without creating
an account or enabling engagement tracking.

The app is intentionally small operationally: React Router SSR on Express,
Prisma + SQLite, staff authentication and role-based access, Resend-backed email in production,
and image blobs normalized with `sharp`.

## Stack

| Concern    | Choice                                                   |
| ---------- | -------------------------------------------------------- |
| Framework  | React 19 + React Router v8 (SSR, file-based routes)      |
| Server     | Express                                                  |
| Styling    | Tailwind CSS v4 + shadcn/ui                              |
| Validation | Conform + Zod                                            |
| Database   | Prisma + SQLite                                          |
| Auth       | Admin-only email/password + password-reset links         |
| Images     | Stored in SQLite as blobs, normalized with `sharp`       |
| Email      | Resend API in production, in-memory inbox in development |
| Tests      | Vitest + Playwright                                      |
| Deploy     | Fly.io + LiteFS                                          |

## Development

Local setup, environment variables, admin bootstrap, common commands, testing,
and pull request expectations live in [CONTRIBUTING.md](CONTRIBUTING.md).

Run `npm run storybook` for the component catalogue on port 6006. It demonstrates
the app's public and admin UI with fictional data and ships at `/storybook/` in
production builds. See the [catalogue authoring guide](stories/README.md).

## Project Structure

```text
app/
  components/          reusable UI primitives, layout chrome, forms, icons, and generic admin pieces
  features/            vertical slices for posts, projects, guides, Q&A, content management, auth, PWA, Web Push, and theme
  lib/                 small shared app helpers used across multiple slices
  platform/            cross-cutting browser capabilities shared by product features
  routes/              file-based routes for public pages, auth, admin, sitemap, and dev helpers
  server/              server infrastructure: Prisma, env, email, logging, security, image pipeline
  styles/              Tailwind theme and global CSS
docs/                  agent-facing product, design, architecture, security, reliability, and plan guidance
prisma/                schema, migrations, seed script, and local SQLite files
server/                Express entrypoint used by development and production server boot
tests/                 unit, integration, e2e, fixtures, factories, and test helpers
scripts/               typed build, agent, repository-check, PWA, and test orchestration
public/                static assets
```

Route files own request-level loader/action coordination, route metadata, and
page composition. Reusable domain schemas, intent constants, components, and
server logic live in `app/features/*`. Cross-cutting server pieces that should
not know about a domain live in `app/server`, and generic UI remains in
`app/components`.

The high-level system map lives in [ARCHITECTURE.md](ARCHITECTURE.md), with
mechanically enforced dependency rules in
[docs/architecture/boundaries.md](docs/architecture/boundaries.md).

## Agent Knowledge System

Start with [AGENTS.md](AGENTS.md). Deeper repository guidance is organized by
owner:

- [product sense](docs/PRODUCT_SENSE.md) and
  [product specifications](docs/product-specs/index.md)
- [design](docs/DESIGN.md) and [frontend](docs/FRONTEND.md)
- [security](docs/SECURITY.md) and [reliability](docs/RELIABILITY.md)
- [durable design decisions](docs/design-docs/index.md)
- [execution-plan conventions](docs/PLANS.md) and
  [tracked technical debt](docs/exec-plans/tech-debt-tracker.md)

Useful route groups:

| Area      | Routes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public    | `/`, `/objave`, `/objave/:slug`, `/objave/otvori/:id`, `/dolazim/:postId`, `/dolazim/link/:token`, `/projekti`, `/projekti/:slug`, `/vodic`, `/vodic/:slug`, `/pitanja-i-odgovori` (redirect), `/pitanja-i-odgovori/:id`, `/pitanja-i-odgovori/hvala`, `/kontakt`, `/obavijesti`, `/robots.txt`, `/sitemap.xml`                                                                                                                                                                                                                                                                  |
| Auth      | `/prijava`, `/zaboravljena-lozinka`, `/nova-lozinka/:token`, `/odjava`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Admin     | `/admin`, `/admin/objave`, `/admin/objave/nova`, `/admin/objave/:id`, `/admin/objave/:id/pregled`, `/admin/dogadjaji`, `/admin/dogadjaji/:id`, `/admin/dogadjaji/:id/qr`, `/admin/projekti`, `/admin/projekti/novi`, `/admin/projekti/:id` with `/faze`, `/prikupljanje`, `/novosti`, `/fotografije`, `/pregled` and `/qr`, `/admin/vodic`, `/admin/vodic/novi`, `/admin/vodic/:id`, `/admin/vodic/:id/pregled`, `/admin/namazi`, `/admin/pitanja`, `/admin/pitanja/:id`, `/admin/vazni-datumi`, `/admin/kontakt`, `/admin/obavijesna-traka`, `/admin/korisnici`, `/admin/uloge` |
| Dev-only  | `/dev/last-email` when `ENABLE_TEST_ROUTES=true`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Resources | `/slike/:id`, `/slike/projekat/:id`, `/manifest.webmanifest`, `/resources/dogadjaji/:id/termin.ics`, `/resources/healthcheck`, `/resources/readiness`, `/resources/web-push/subscription`, `/resources/web-push/reminders`                                                                                                                                                                                                                                                                                                                                                       |

## Deployment

Production is designed for Fly.io with LiteFS:

- the Docker image runs the built app on Node 24 Alpine
- `start.sh` applies `prisma migrate deploy` on boot
- the first seed assigns administrators. Manage later access in the admin panel
- Fly routes traffic using the database-aware `/resources/readiness` check;
  `/resources/healthcheck` remains a shallow process diagnostic

The [deployment workflow](.github/workflows/deploy.yml) automatically deploys a
push to `master` after CI passes, if that commit is still the branch tip and its
message does not contain `[skip deploy]`. Manual workflow dispatch is also
available and does not require a preceding CI run.

Deployment configuration lives in `Dockerfile`, `fly.toml`, `litefs.yml`, and
`start.sh`. The džemat's public identity lives in `app/dzemat.config.ts`; to run
the app for another džemat, follow
[Deploy Moj Džemat for your džemat](docs/deploy-your-dzemat.md).
Environment-specific values stay outside the repo. Before deploying, make sure
these values are set in Fly secrets or environment configuration:

- `APP_URL`
- `SESSION_SECRET`, `PASSWORD_RESET_SECRET`, and `HONEYPOT_SECRET`
- `ADMIN_SEED_EMAILS`
- `RESEND_API_KEY` and `EMAIL_FROM`
- optional analytics: `CLOUDFLARE_WEB_ANALYTICS_TOKEN`
- optional Web Push: `WEB_PUSH_ENABLED`, `WEB_PUSH_VAPID_PUBLIC_KEY`,
  `WEB_PUSH_VAPID_PRIVATE_KEY`, and `WEB_PUSH_ENCRYPTION_KEYS`; follow the
  [Web Push rollout guide](docs/design-docs/web-push.md) before enabling it

Leave `ENABLE_TEST_ROUTES`, `HONEYPOT_SKIP_MIN_AGE`, and
`DISABLE_RATE_LIMITING` unset or `false` in production.

The focused PWA production checklist and cleanup-worker procedure live in
[docs/design-docs/pwa-runtime-and-recovery.md](docs/design-docs/pwa-runtime-and-recovery.md).

## Community And Security

- [CONTRIBUTING.md](CONTRIBUTING.md) - local setup, testing, and PR expectations
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) - community standards
- [.github/SECURITY.md](.github/SECURITY.md) - how to report vulnerabilities privately
- Use the issue templates under [.github/ISSUE_TEMPLATE](.github/ISSUE_TEMPLATE)
  for bugs, features, and other work
