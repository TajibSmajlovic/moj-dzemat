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

## Online administrators

The header counts other accounts with a visible admin tab that checked in within
the last 60 seconds. A tab checks in when it becomes visible and every 30 seconds
while visible. Multiple tabs or devices for one account count once. The indicator
disappears when the editor is alone.

Hover, tap or activate the count with the keyboard to see names. Unnamed accounts
appear under “Bez imena”. Presence is temporary and covers the whole admin area.

## Managed content

### Posts

Editors create, preview, update, publish, unpublish, pin, feature, and delete
posts. [Events](posts.md#events) also have a list and pages of their own, with
their [sign-ups](posts.md#event-sign-ups). The complete editorial and first-publication contract lives in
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
answered questions, restore hidden questions, and delete records. The count beside
"Pitanja" is the number of pending questions. On a phone the menu button adds the
names that wait for approval. See
[the Q&A specification](questions-and-answers.md#moderation).

### Important dates

Editors create, edit, and delete dated community items. A date is stored as UTC
midnight for a calendar day so display does not shift across time zones. Annual
items show their next occurrence without changing the stored source date. The
homepage shows occurrences in the 12 months starting today, nearest first, in one
list with [event times from posts](posts.md#event-times). What people come to is an
[event](posts.md#events), not an important date. A reminder link reveals the matching
date and full description, including entries beyond the first four. Stale
links leave the calendar unchanged.

Reminders start off. When the clock is configured, editors can choose 18:00
the previous day or 09:00 on the day in Europe/Sarajevo. The optional message
has a 240-character limit. The default message shows the occurrence date.
Fixed yearly dates repeat once per eligible year. A one-off date reminds once
per event day, so moving it to another day schedules a new reminder. Changing
the time after a send or a missed slot does not reopen that occurrence. The
editor shows the next eligible year or explains that the date was processed.
Enter moving religious dates separately. Removing or changing a reminder cancels
obsolete work. A past event keeps its reminder choice without a send time;
an upcoming event whose chosen time has passed asks for another choice.
Editors decide whether an additional post about that occasion adds value. An
event that has its own post gets its reminder [in that post](posts.md#event-times).

### Contact and community information

`/admin/kontakt` shows everything on one screen. Each row opens a form for only
that part.

- **People and numbers** is one list of contacts for the whole site. A contact
  has a role and optionally a name, number, e-mail and note. Editors choose
  whether the contact page shows it. [Guides](guides.md) and
  [projects](projects.md#ways-to-help) choose from the same list, so a changed
  number is right everywhere at once. A contact they show keeps a number. Deleting
  one names the guides and the projects that lose it. A row says where the contact
  is shown only when that is not the contact page.
- **The other parts** are the text about the džemat, e-mail and office hours, the
  bank account, and the location. One singleton record owns them, and each part
  can be hidden. Only a filled-in part that is hidden is marked.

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

An editor may explicitly send one alert on activation. The choice starts
unchecked, including on list activation. Silent activation leaves the option
available on a later activation. A requested alert consumes the opportunity
even with no subscribers. Create another banner for a fresh alert. Edits
and removal never send. Replacing, hiding, deleting or changing the message
cancels outstanding delivery. Tapping an alert expands the matching active
banner so visitors can read a long message in full. It scrolls with the page
so a long message leaves room for reading. A quick action from an outdated
list asks the editor to refresh before changing the active banner.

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
