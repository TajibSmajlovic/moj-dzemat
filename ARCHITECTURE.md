# Architecture

Moj Džemat is one deployable Node.js application with a React Router server
renderer mounted in Express. Public pages, administration, resource routes, and
background web-push work share the same codebase and SQLite database.

## System boundaries

```mermaid
%%{init: {"flowchart": {"curve": "monotoneY"}}}%%
flowchart TB
    page["Page in the browser"]
    clock["Reminder clock<br/>optional Cloudflare Worker"]

    subgraph fly["Fly.io"]
        proxy["Fly proxy<br/>wakes the Machine"]
        express["Express"]
        app["React Router routes and<br/>feature server modules"]
        db[("SQLite<br/>through LiteFS")]
        dispatcher["Web Push dispatcher"]
    end

    resend["Resend"]
    hibp["Have I Been Pwned"]
    push["Browser push services"]
    worker["Service worker<br/>on the visitor's device"]

    page -->|"HTTPS"| proxy
    clock -->|"wake request"| proxy
    proxy --> express
    express --> app
    app -->|"password reset email"| resend
    app -->|"Prisma"| db
    app -->|"new password check"| hibp
    db <-->|"saved deliveries"| dispatcher
    dispatcher -->|"encrypted message"| push
    push -->|"notification"| worker
```

The browser also loads Cloudflare Web Analytics, YouTube videos, and Google Maps
directly from those companies, limited by the
[Content-Security-Policy](docs/SECURITY.md#http-and-deployment-controls).

The application saves a notification in the database in the same transaction as
the change that causes it, then starts the dispatcher in the same process. The
dispatcher sends the saved deliveries, so a push failure never undoes a
publication. The Web Push guide draws
[how a reminder is sent](docs/design-docs/web-push.md#how-a-reminder-is-sent) and
[the states of a delivery](docs/design-docs/web-push.md#notification-and-delivery-states).

Express owns liveness, security headers, canonical-host redirects, request IDs,
structured request logs, static production assets, and process shutdown. React
Router owns readiness, HTML rendering, route data, mutations, error boundaries,
and resource behavior.

## Source ownership

- `app/routes/` and `app/root.tsx` compose product features for a request.
- `app/features/<name>/` owns one product domain's UI and server behavior.
- `app/platform/` owns reusable browser capabilities such as view transitions.
- `app/components/`, `app/lib/`, and `app/server/` are shared foundations.
- `app/components/layout/` and `server/` are composition boundaries, not generic
  foundations.

The mechanically enforced dependency rules and approved feature contracts live
in [docs/architecture/boundaries.md](docs/architecture/boundaries.md). Run
`npm run architecture:check` after changing imports.

## Product domains

- `posts` owns post authoring, publication state, media, events and their sign-ups,
  URLs, and public display.
- `projects` owns project pages, confirmed amounts and their history, payment
  details, phases, and project photos. Its news are linked posts.
- `guides` owns short instructions, the prepared texts, and which contacts each one shows.
- `prayer-times` owns the times the mosque decides and when each one is shown.
- `qa` owns anonymous question submission, moderation, answers, and public display.
- `auth` owns staff accounts, roles, permissions, invitations, sessions, login and password reset.
- `contact` owns the contact page and the contacts that guides and projects choose from.
- `announcements` and `important-dates` own their public and admin data.
- `pwa` owns installation, service workers, offline post snapshots, and recovery.
- `web-push` owns subscriptions, encrypted delivery state, retries, dispatch, and
  the reminder clock that claims due reminders of important dates and post
  events.
- `theme` owns the browser theme preference.

Routes compose multiple domains when a page needs them. A feature does not import
another feature's internal files.

## Deployment identity

One deployment serves one džemat. Its public identity (name, header tagline,
parent organizations, location, and social profiles) lives in
`app/dzemat.config.ts` and is compiled into both the server and browser bundles,
including the offline page. `app/lib/branding.ts` derives the site name and
description from it. The build validates the file, and environment variables
hold only secrets and infrastructure settings. Forks follow
[Deploy Moj Džemat for your džemat](docs/deploy-your-dzemat.md).

## State and integrations

Prisma and the SQLite schema are the authoritative application state. Uploaded
images are normalized and stored as database blobs. Production runs SQLite
through LiteFS on Fly.io. Resend is the production email adapter, while local
development captures messages in memory. Web push uses configured VAPID keys and
stores encrypted subscription material.

Secrets are parsed at startup by `app/server/env.server.ts` and are never part of
the client bundle or agent runtime manifest. Pino emits structured, redacted JSON
to stdout in normal operation and to a per-run NDJSON file in the isolated agent
runtime.

## Runtime and verification

`npm run agent:start` creates an isolated local database, seed, port, cache, log,
and identity manifest. `npm run agent:stop` verifies that identity before cleanup.
The regular E2E runner also uses a temporary database and dynamic port, and never
reuses an existing server.

`npm run agent:verify` is the full local check before a pull request. CI reuses its
constituent repository commands rather than implementing separate architecture or
documentation policies.

Operational ownership and failure behavior are detailed in
[docs/RELIABILITY.md](docs/RELIABILITY.md). Authentication, untrusted inputs,
secrets, personal data, and browser-storage boundaries are detailed in
[docs/SECURITY.md](docs/SECURITY.md). User-visible domain contracts live in the
[product specification index](docs/product-specs/index.md).

## Known limits

Operational assumptions and recovery gaps are owned by
[docs/RELIABILITY.md](docs/RELIABILITY.md). Accepted limitations and their exit
conditions are tracked in
[docs/exec-plans/tech-debt-tracker.md](docs/exec-plans/tech-debt-tracker.md).
