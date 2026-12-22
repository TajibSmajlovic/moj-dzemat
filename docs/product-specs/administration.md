# Administration

The admin area is a private editorial surface for a small set of trusted users.
There is no public registration or role hierarchy.

## Access

- Admin identities are provisioned from `ADMIN_SEED_EMAILS` by the idempotent
  seed. A seeded user may exist without a password until the reset flow is used.
  Removing an email from the seed configuration does not revoke an existing
  account; access follows the database account and session state.
- Login accepts email and password, applies honeypot and rate-limit checks, and
  returns the same credential error regardless of which credential was wrong.
- Forgot-password returns the same visible result for known and unknown email
  addresses.
- A valid reset sets the password, revokes all older sessions, creates a new
  session, and redirects to the posts admin area.
- Authentication forms and their server validation feedback remain visible before
  JavaScript loads.
- Every `/admin` route is protected by server middleware. Admin and auth pages
  are not indexed by search engines.

Security details and rotation rules live in
[SECURITY.md](../SECURITY.md#authentication-and-authorization).

## Managed content

### Posts

Editors create, preview, update, publish, unpublish, pin, feature, and delete
posts. The complete editorial and first-publication contract lives in
[the posts specification](posts.md#editorial-behavior).

### Projects

Editors create, publish, hide and update projects, confirm amounts, and manage
phases, photos, ways to help and linked posts. The contract lives in
[the project specification](projects.md).

### Guides

Editors write, preview, publish, hide, reorder and delete guides, starting from
prepared texts. The contract lives in [the guide specification](guides.md#editing).

### Prayer times

One singleton record holds the times the mosque decides. See
[the prayer time specification](prayer-times.md#editing).

### Questions

Editors work through unanswered and answered queues, save or edit answers, hide
answered questions, restore hidden questions, and delete records. Counts in the
admin navigation reflect pending questions. See
[the Q&A specification](questions-and-answers.md#moderation).

### Important dates

Editors create, edit, and delete dated community items. A date is stored as UTC
midnight for a calendar day so display does not shift across time zones. Annual
items show their next occurrence without changing the stored source date. The
homepage shows occurrences in the 12 months starting today, nearest first, in one
list with [event times from posts](posts.md#event-times). A date that has its own
post belongs in that post, not here.

### Contact and community information

`/admin/kontakt` shows everything on one screen. Each row opens a form for only
that part.

- **People and numbers** is one list of contacts for the whole site. A contact
  has a role and optionally a name, number, e-mail and note. Editors choose
  whether the contact page shows it, and [guides](guides.md) choose from the same
  list, so a changed number is right everywhere at once. A contact used in a
  guide keeps a number. Deleting one names the guides that lose it.
- **The other parts** are the text about the džemat, e-mail and office hours, the
  bank account, and the location. One singleton record owns them, and each part
  can be hidden.

Bank supporting details require an account, and an account requires a
beneficiary. Domestic accounts must have correct control digits. Replacing a
saved account needs an explicit confirmation, because projects without their own
account use it too. Public loaders receive only shown contacts and enabled parts.
Enabled contact and payment information remains readable before JavaScript loads.

### Announcement bar

Editors create, edit, activate, deactivate, and delete announcement messages.
At most one announcement is active: activating one deactivates the others in
the same write flow. Public pages show the newest active row. Writes invalidate
the process-local read cache.

## Feedback and failure behavior

- Forms return field-level validation where the editor can correct input.
- Mutations produce explicit success or failure feedback through the shared
  toast and error-boundary patterns.
- Actions that destroy something, or that editors cannot take back, ask for
  confirmation. The specifications of posts and projects name the other changes
  that ask.
- Missing records return not found, except where repeating a finished change is
  harmless.
- Server-side authorization and validation remain authoritative even when the
  browser UI disables or hides an action.

## Acceptance evidence

Admin integration tests own middleware, loaders, actions, not-found behavior,
and database invariants. The Playwright suites for auth, posts, Q&A, important
dates, contact, and announcements own the rendered editorial workflows.
`tests/e2e/server-rendering.spec.ts` checks authentication forms before JavaScript;
`tests/e2e/kontakt.spec.ts` checks saved public contact and payment information
with JavaScript disabled.
