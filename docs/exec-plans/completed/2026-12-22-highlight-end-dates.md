# Give featured and pinned posts a last day

Status: completed
Updated: 2026-12-22
Owner: Claude (agent), with product decisions from Tajib

[Issue #213](https://github.com/TajibSmajlovic/moj-dzemat/issues/213): editors have to
remember to remove every highlight by hand, so old notices stay featured for
months. On 2026-12-22 the public homepage filled all five featured slots, two of
them with posts from 30 April.

This plan covers posts, in [PR #219](https://github.com/TajibSmajlovic/moj-dzemat/pull/219).
The issue stays open for the announcement bar, which [gets its own plan](#announcement-bar).

## Acceptance criteria

- [x] Editors can give a featured or pinned post 7 days, 30 days, a chosen date or
      no limit, see the last day before saving, and extend or remove it later.
- [x] After the last day the post leaves the featured section and sorts by its
      publication date. Its URL, content, publication date and `updatedAt` stay
      the same, and nothing is sent.
- [x] The public site and the admin list agree on both sides of midnight in
      Europe/Sarajevo, in summer and winter time.
- [x] `npm run agent:verify` passes.

## Decisions and reasons

Tajib accepted these on 2026-12-22.

- **Store the last day, decide on read.** Each highlight has an optional last day.
  Every read compares it with today in Sarajevo. Nothing runs at midnight: Fly
  suspends the idle Machine, so an in-process job would not fire, and a job would
  also change `updatedAt` and the sitemap's `lastmod`.
- **A calendar day, not an instant.** The last day is stored as UTC midnight, like
  `ImportantDate.date`. The whole day counts, and clock changes cannot move it.
- **Two independent last days.** `featuredUntil` and `pinnedUntil` are separate. With
  one shared date, renewing one expired flag would bring the other back. When the
  editor turns on the second flag, it starts from the first one's choice.
- **30 days is preselected.** "Bez vremenskog ograničenja" is a deliberate choice,
  because editors mostly keep what is offered. The banner will start at 7 days.
- **The form submits the date, not the preset.** "7 dana" fills in today + 7, and
  that date is what the editor sees and what is saved. Editing a post later does
  not extend its highlight.
- **No limit is an explicit value.** The form sends `none`. A missing or blank date is
  an error, so clearing the date field cannot silently remove the limit.
- **Turning on from the list asks for the duration.** Turning off stays one click.
  Both are explicit actions instead of a toggle: a toggle flips the stored flag, so
  on an expired post "Istakni" would have switched it off.
- **An expired highlight reads as off everywhere**, including the edit form. Saving the
  form clears it.
- **Existing highlights keep no limit** until an editor picks one.

Not planned: a start date, a reminder before the end, reading dates from the text,
and separate defaults per post type.

## Starting state

- `orderBy: { pinned: "desc" }` in the public and admin lists. Prisma cannot order by
  an expression, so an expired pin would still sort first. The lists read running
  pins first and then the rest.

## Announcement bar

Start after [PR #206](https://github.com/TajibSmajlovic/moj-dzemat/pull/206) merges, because
that PR rewrites the same form, list, route and intents. What the next plan has to cover:

- A banner disappears after its last day. `getActiveAnnouncement()` caches the active row
  for five minutes, so check the last day on every read, not only when the row is fetched.
- An older banner stays inactive and a newer one visible.
- The alert behavior from PR #206 stays the same, and an expired banner can be activated
  again. That PR returns early when the stored `isActive` already matches the requested
  state, so that check and the alert option must use the running state.

## Evidence for posts

- The final `npm run agent:verify` passed: 657 unit and integration tests, 228 Storybook
  tests, 90 browser tests, 12 production PWA tests, static checks and runtime smoke.
- `tests/unit/end-date.test.ts` checks the last second of the last day and the midnight
  after it in summer, winter and on both clock-change days.
- `tests/integration/posts/public-post-visibility.server.test.ts` compares featured-only,
  pinned-only, combined and unlimited posts across midnight, and the stored rows stay
  identical. The admin list test covers expired and running pins across two pages.
- `tests/e2e/posts.spec.ts` sets, extends and removes a last day in the form and the list.
- In an isolated runtime, moving a post's last day from today to yesterday removed it from
  the featured section and the top of the list. Its link still returned 200.
- The list was viewed at 390, 820, 912 and 1440 px and the form at 390, 820 and 1440 px,
  with the form also in the dark theme.

One full run failed because the new list story checked its dialog while it was still
fading in. The story now waits for the dialog, like the existing dialog stories.

A review of the visual report changed four things. Cards side by side keep their
actions level when one has more badges. The notification note is back at the end of the
settings, so forms without a highlight look the same as on `master`. The year of the last
day no longer wraps alone. The report captures sticky bars and panels at their place in the
page: the running app always had the action bar at the bottom of the screen and the settings
level with the title. The local report against `master` fell from nine changed stories to two.

Confirmation messages were sometimes lost when the refreshed page dropped the row or photo
that sent the request. Removing an old post from the top lost 5 of 16 messages on `master` and
9 of 16 on this branch. The admin routes now show the message in `clientAction`, as soon as the
result arrives, and the same measurement lost none of 44.

A CI run saved the old last day after the test had entered a new one. React hydrates a field
without reading what was typed before it loaded, and the next render restores the old value.
The duration field now adopts what it shows, and a browser test delays the scripts to prove it.

## Known limits

- After a suspended Machine resumes, its clock
  [can lag a few seconds](https://docs.fly.io/reference/suspend-resume). The first
  visitor of the morning may see a highlight that ended at midnight once more. This
  has not been measured in production.
- A draft's last day counts from the save, not from its later publication.

## Recovery

The migration only adds nullable columns. A build without this change ignores them,
so a rollback needs no data change; expired highlights would show again.
