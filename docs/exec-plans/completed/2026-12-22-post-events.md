# Add event times to posts and one upcoming list on the homepage

Status: completed
Updated: 2026-12-22
Owner: posts feature maintainer, with product decisions from Tajib

[Issue #214](https://github.com/TajibSmajlovic/moj-dzemat/issues/214) asks for an
event an editor enters once, inside the post. The post, the homepage and the
visitor's calendar then show the same date, time and place.

Tajib accepted the five product decisions below and approved this plan on
2026-12-22. The implementation is complete and in review. The checks on real
phones need the deployed site and belong to the issue.

## Acceptance criteria

- [x] An editor can save any post type with zero to ten event times. A post
      without one behaves exactly as before.
- [x] Each event time has a date, an optional place and one kind of time: a clock
      start with an optional end, after a named prayer, or not stated.
- [x] A post appears once in the homepage list, at its next event time, with a
      link to the post. Its other upcoming days are named in the same row.
- [x] The list merges event times with standalone and annual important dates in
      date order, covers the next 12 months and crosses the year boundary.
- [x] A past event time leaves the list the next day. The post stays available and
      still shows its times.
- [x] Drafts and hidden posts expose no event data in the list, the post page or
      the calendar file. Editing, hiding or deleting a post takes effect on the
      next request.
- [x] "Dodaj u kalendar" offers a Google Calendar link and an `.ics` file without
      JavaScript. A clock time lands on the right Sarajevo hour in winter and
      summer. A prayer-relative time becomes an all-day entry that names the
      prayer and never a clock time.
- [x] A saved offline copy of a post includes its event times.
- [x] An event sends no notification of its own. First publication remains the
      only push for the post.
- [x] `npm run agent:verify` passes.

## Verified starting state

Inspected `master` at `4ec7673` and the live site on 2026-12-22.

- The live site has 30 posts since 30 April 2026. Of its 8 `obavijest` posts, 3
  announce an event, and none fits one date with one start time:
  - [Mekteb registration](https://mojdzematdonjemostre.ba/objave/mekteb-upis-2026)
    runs on two days, 09:00 to 13:00. Its poster names only the first day.
  - [Elections](https://mojdzematdonjemostre.ba/objave/izbori-obavijest) ran from 9
    to 19. The hours are only on the poster.
  - [Mevlud](https://mojdzematdonjemostre.ba/objave/tradicionalni-mevlud-u-nasem-dzematu)
    was "nakon jacije namaza". That is only on the poster too.
- 13 of the 30 posts are `smrtovnica`. The one poster inspected gives the dženaza
  time and place only in the image.
- `getUpcomingImportantDates` stops at 31 December by design, and an E2E test
  asserts it. The live homepage has no "Važni datumi" section on 22 December.
- At 390 × 844 the section would start about 2,900 px down the live homepage,
  roughly 3.5 screens.
- `PostDetailArticle` renders both the public page and the admin preview.
- `PostSnapshotSchema` is a strict object, so the offline copy drops any field it
  does not name.
- The service worker leaves `/resources/` navigations alone, so a calendar file
  there never falls back to the offline page.
- [PR #206](https://github.com/TajibSmajlovic/moj-dzemat/pull/206) is open and
  changes the same homepage route, important-dates section and post form.

## Product decisions

1. **Several event times per post.** One time cannot hold the registration notice
   that motivated the issue.
2. **The list stays between "Najnovije objave" and the Q&A preview**, the order
   set in [PR #218](https://github.com/TajibSmajlovic/moj-dzemat/pull/218). It
   first moved above the posts with six rows. Tajib moved it back after trying the
   page. Four rows fit on one phone screen, about 760 of 844 px, and a native
   "Prikaži još" disclosure opens the rest.
3. **A rolling 12 months replaces the calendar-year limit** for important dates
   as well. One rule for the whole list avoids a special case for events.
4. **Every post type can have event times.** The section starts closed. This needs
   no rule for changing type, and it lets an editor add a dženaza.
5. **This work does not wait for PR #206.** Tajib merges that PR himself. This
   replaces the earlier decision to finish it first.

## Design

### Data

One new table. A row is one event time, so an empty event cannot be stored.

```prisma
enum EventPrayer {
  sabah
  podne
  dzuma
  ikindija
  aksam
  jacija
  teravija
}

model PostEvent {
  id          String       @id @default(cuid())
  day         DateTime // UTC midnight of the calendar day, like ImportantDate.date
  startMinute Int? // minutes after midnight, Sarajevo wall clock
  endMinute   Int?
  afterPrayer EventPrayer?
  location    String?
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  post   Post   @relation(fields: [postId], references: [id], onDelete: Cascade, onUpdate: Cascade)
  postId String

  @@index([day])
  @@index([postId, day])
}
```

- Store the wall-clock time, because that is what the editor promised. Convert to
  UTC only when building a calendar entry.
- Code never reads the nullable columns directly. One parser turns a row into
  `{ kind: "clock", start, end } | { kind: "prayer", prayer } | { kind: "unstated" }`.
- Place belongs to the row. The inspected obituary has a dženaza and a tevhid at
  the same hour in two places.
- Row ids are stable across edits, because the calendar entry uses them as its
  `UID`. Do not copy `reconcilePostVideos`, which deletes and recreates its rows.

### Modules

| Module                                                  | Responsibility                                                  |
| ------------------------------------------------------- | --------------------------------------------------------------- |
| `app/features/posts/post-event.ts`                      | Time kinds, prayer table, row parser, labels and same-day order |
| `app/features/posts/post-events.server.ts`              | Upcoming event times of published posts, one entry per post     |
| `app/features/posts/admin/post-event-plan.ts`           | Pure create, update and delete plan from stored and sent rows   |
| `app/features/posts/post-event-schema.ts`               | One form row, read into a day, a time kind and a place          |
| `app/features/posts/admin/post-event-persist.server.ts` | Applies the save plan in the post's transaction                 |
| `app/features/posts/post-event-calendar.ts`             | Calendar entry of one event                                     |
| `app/features/posts/admin/components/`                  | The "Termini" form section                                      |
| `app/lib/calendar-entry.ts`                             | Pure `.ics` text and Google link from one generic entry         |
| `app/lib/date.ts`                                       | Sarajevo wall-clock time to instant                             |
| `app/components/calendar-menu.tsx`                      | Native `details` menu with the two calendar links               |
| `app/features/important-dates/`                         | 12-month window and the generic upcoming list                   |
| `app/routes/resources.dogadjaji.$id.termin[.]ics.tsx`   | The calendar file                                               |

`posts` and `important-dates` do not import each other. The homepage route maps
both results to the generic list entry, as the
[architecture boundaries](../../architecture/boundaries.md#feature-isolation)
require. No new dependency is needed.

### Editor

- The section is named "Termini" and sits before the text, so the editor meets it
  before typing the date there. Without rows it is only a "Dodaj termin" button.
- One "Vrijeme" select offers a clock time, each prayer, or no stated time. The
  planned second select for the prayer would only add a step.
- The buttons are not submit buttons. Enter in a text field uses a form's first
  submit button, which would have added a row instead of saving the post.
- "Dodaj još jedan termin" copies the previous row and moves it one day forward.
- The first row suggests the configured džemat address as the place.
- Rows are part of `PostFormSchema`, so errors land on the exact field.
- A past day that the editor sets now is refused with "Datum je prošao.
  Provjerite godinu." A saved past day never blocks editing an old post, and its
  place or time can still be corrected.
- An end must be later than the start. An event past midnight leaves the end empty.
- A submitted row id that the post does not have becomes a new row, so a save can
  never change another post's event.
- Help text says the time does not need repeating in the text. When a saved time
  changes, the form asks the editor to check the text and the poster.
- The important-date form says that an event from a post is added in the post.

### Public list and post page

- The section heading becomes "Događaji i važni datumi".
- Rows sort by day. Within a day, unstated times come first, then clock and prayer
  times. Each prayer has a fixed sort position that is never shown or exported.
- An annual date shows its next occurrence. 29 February keeps its existing rule.
- The post page shows its times above the photos, and past ones as "Završeno".
- When PR #206 updates from this change, a reminder link must still land on its
  row. Open the disclosure when the selected row is inside it, and
  delete that PR's 31 December exception, which the 12-month window makes
  unnecessary.

### Calendar entry

- Clock times are written in UTC, so the file needs no time zone block.
- Without an end, the file omits `DTEND`, which
  [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545) allows. The Google link
  requires an end, so it repeats the start.
- Prayer and unstated times are all-day entries. The title carries the prayer, for
  example "Mevlud (poslije jacije)".
- Escape text, fold lines at 75 octets without splitting a Bosnian letter, and end
  lines with CRLF.
- The link in the entry is `/objave/otvori/:id`, which survives a changed address.
- Serve `text/calendar; charset=utf-8`, `Content-Disposition: inline` and
  `Cache-Control: no-store`. A draft, hidden or missing post returns 404.
- Both links are needed. Google documents importing a file
  [only from a computer](https://support.google.com/calendar/answer/37118?hl=en&co=GENIE.Platform%3DAndroid).

### Offline copy

Add an optional list of finished text lines to `PostSnapshotSchema` and keep the
schema version, so existing saved copies stay readable. An offline page cached
before the update skips new copies until the service worker updates.

## Milestones

| Milestone                                                           | Status |
| ------------------------------------------------------------------- | ------ |
| 1. Table, migration, time kinds, save plan and their tests          | Done   |
| 2. "Termini" in the form, post page, admin preview and offline copy | Done   |
| 3. 12-month window and the merged homepage list                     | Done   |
| 4. Calendar file, Google link and menu                              | Done   |
| 5. Stories, specifications and `agent:verify`                       | Done   |

Milestones 1 to 4 each end with their focused tests passing. They ship together
in one pull request, because the form without the list would mislead editors.

## Validation

- **Unit:** row parser, save plan, labels, same-day order, wall clock to UTC on
  both clock-change days, line folding with Bosnian letters, and text escaping.
- **Integration:** draft and hidden posts in the list and the file, stable ids
  after an edit, moving an event from December to January, a row id from another
  post, a past row, delete cascade, and 31 December to 1 January.
- **E2E:** two-day registration, an event after jacija, a standalone annual date,
  and the list and menu without JavaScript.
- **Visual:** form, list and post page at 390, 820 and 1440 px in both themes.
- **Phones, after deployment:** iPhone Safari, the installed iPhone app, Android
  Chrome and the installed Android app.

Evidence from 2026-12-22:

- `npm run agent:verify`, after updating the branch to `master` at `16d02d9`:
  passed. 698 unit and integration tests, 232 Storybook tests, 70 browser tests,
  12 production PWA tests and 10 screenshot tool tests, with lint, types, knip and
  the architecture check.
- The same pull request then fixed the browser tests that had blocked a deployment.
  Two causes made them fail now and then: a test used a page before React listened
  to it, and one measured the previous page. With React held back for 600 ms, 34 of
  85 old tests failed and none of the 70 that remain. Those 70 also passed three
  times each on a processor slowed down six times.
- The first full run failed on a story that expected a single Google link, on the
  formatting of this file, and once on the existing test that deletes a photo.
  The first two are fixed. The photo test then passed eight times in a row.
- Before that update, screenshots of the list, post page and form at 390, 820 and
  1440 px, with the list and post page also in the dark theme. No horizontal
  overflow and no console errors.
- The running app served 2 January 09:00 as `20270102T080000Z`, 10 April 08:00 as
  `20270410T060000Z`, and the mevlud after jacija as a whole day.
- No iOS simulator is installed on the development Mac, so nothing has shown yet
  how an iPhone opens the file.

## Findings and risks

- No Apple documentation was found for how Safari opens a calendar file. `inline`
  rests on [another project's report](https://github.com/Beyond-Movement/Beyond-Movement-Backend/pull/18).
  If the installed iPhone app shows a blank page, stop and revisit the menu.
- A visitor who saved an event is not told when it moves. The entry links back to
  the post for that reason.
- A poster can still show an old time. The form can only remind the editor.
- The missing "Slika obrisana." message was found here and has since been fixed on
  `master` in [PR #219](https://github.com/TajibSmajlovic/moj-dzemat/pull/219).
- This migration has an earlier date than `add_highlight_end_dates`, which reached
  `master` first. `prisma migrate deploy` on a database with only the `master`
  migrations applied this one without errors.
- The production database has no verified backup, see
  [TD-001](../tech-debt-tracker.md). The migration only adds a table.

## Out of scope

- A month view or separate calendar page. Three events in eight months would
  leave it empty.
- Weekly recurrence, which would fill the list with regular classes.
- A calendar subscription. Google's phone apps
  [cannot add one](https://support.google.com/calendar/answer/37100?hl=en&co=GENIE.Platform%3DAndroid).
- Google event markup. Bosnia and Herzegovina is not among the
  [supported regions](https://developers.google.com/search/docs/appearance/structured-data/event).
- Event reminders, change alerts and prayer times from an outside service.
- Ending a highlight after the event, which belongs to
  [issue #213](https://github.com/TajibSmajlovic/moj-dzemat/issues/213).

## Recovery

The migration creates one table and changes no existing row. The previous build
ignores that table, so rolling back the application is safe and keeps the entered
event times. Do not drop the table as part of a rollback.

## Remaining work

1. Check "Dodaj u kalendar" on the deployed site with a real iPhone and a real
   Android phone, in the browser and in the installed app. Issue #214 stays open
   until then.
2. When PR #206 updates from this change, keep a reminder link landing on its row.
   The [list design](#public-list-and-post-page) describes how.
