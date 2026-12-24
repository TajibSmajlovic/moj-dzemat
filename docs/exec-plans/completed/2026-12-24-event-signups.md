# Events as their own type, with sign-ups

Status: completed
Updated: 2026-12-24
Owner: posts feature maintainer, with product decisions from Tajib

Many events need a head count: how many meals, chairs or places in a bus. Today
people answer in Viber groups and by phone. "Dolazim" lets a visitor sign up for an
event without an account, and gives the board one list.

The first version attached sign-ups to one event time of any post. Trying it showed
that editors could not find where to turn them on, that an ordinary obavijest is not
what they think of as an event, and that an obituary has no use for them. So events
became a post type of their own, "Događaj", with a list and a page for each event.

Tajib approved both parts on 2026-12-24 and asked for all of it in one change.

## Acceptance criteria

- [x] An event is a post of its own type. It has up to ten dates and needs one to be
      published. An obituary keeps one optional date for the dženaza. Other types have
      none, and a stored date is never dropped silently.
- [x] Editors find every event in one list, and each event has a page with its state,
      dates and sign-ups. The menu counts the names that wait for them.
- [x] An editor turns sign-ups on for the whole event, with a last day, an optional
      number of places and an optional public list of names.
- [x] A visitor signs up with one name and one number of people, without an
      account, an e-mail or a phone, also without JavaScript.
- [x] The browser remembers its sign-ups. The visitor can change or cancel them,
      sign up someone else, and take a secret link to another device.
- [x] Sign-ups never exceed the places, also when two people take the last ones
      together, and a repeated submission saves one sign-up.
- [x] A person is on the public list only when the editor turned the list on and the
      person checked the box. The page never contains the full name of someone who chose
      initials or whose full name an editor has not approved. The numbers on the list add
      up to the total.
- [x] Editors add people who called, correct, approve and remove sign-ups, close and
      reopen them, and print the list and a poster with a QR code.
- [x] Moving an event keeps its sign-ups and moves their last day, which the form shows
      before saving.
- [x] Visitors see the day of an event on its card, and a list of the next and past
      events.
- [x] Sign-ups are gone seven days after the last date of the event, whether or not
      reminders are configured, and their names do not stay in free database pages.
- [x] Logs contain neither names nor secret links.
- [x] `npm run agent:verify` passes.

## Verified starting state

Inspected `master` at `1f0428a` and the live site on 2026-12-24.

- `PostEvent` rows keep their id when a post is saved. `savePostEvents` deletes rows
  the form no longer contains.
- No public post on the live site had an event time. Drafts could not be checked.
- The public site has no account. The only public form is the question form, with a
  signed honeypot that expires after 15 minutes and a limit per address.
- Cloudflare Web Analytics on public pages follows client navigations and sees
  every address, so a secret must not stay in one.
- `redactLogPath` hides only `/nova-lozinka/:token`.
- SQLite keeps deleted rows in free pages. In a scratch database with 50 names, all
  50 stayed readable in the file after a delete. With `secure_delete` none did.
- The app runs as one process on one machine, and the SQLite adapter runs one
  transaction at a time.
- A merge to `master` deploys. Nothing changes for visitors until an editor creates an
  event.

## Product decisions

1. **People come on a certain day? Then it is a "Događaj".** A day that is only marked is
   an important date. Everything else is an ordinary post.
2. **An obituary keeps one optional date**, named "Dženaza", without sign-ups.
3. **One sign-up covers the whole event**, also when it has several dates.
4. **One number of people**, without separate children, and no phone or e-mail.
5. **Names are deleted seven days after the event.**
6. **The public list is an editor's choice per event and a checkbox per person**, both
   off at first. Initials are public at once. Only a full name needs approval, and until
   then initials stand in for it.
7. **No waiting list.** A full event points to the board, and an editor can go over
   the limit.
8. **The page of an event offers sign-up once**, right below the date and the place. It
   first stood under the title and again after the text, under two names. Luma, Meetup
   and Mobilizon also put it before the description.

## Technical decisions

- An event stays a `Post`. A table of its own would repeat the text, photos, address,
  notifications and offline copy that posts already have.
- `POST_TYPE_DATES` says how many dates each type can have and whether it needs one.
- `PostSignups` holds the rules, at most one row per post, and exists only while the
  event takes sign-ups. `EventSignup` belongs to it. `closedAt` holds the editor's early
  stop, because saving the event must not reopen sign-ups.
- The names are deleted in the transaction that writes `finalPeople`, so the total stays
  and a repeated run changes nothing. An event without a date keeps its sign-ups.
- The form for a saved event does not submit the rules of its sign-ups. Two open tabs
  therefore cannot overwrite each other's rules. The side panels for the rules and for
  one sign-up send back the values they opened with, and a save based on older values is
  refused.
- A secret token per sign-up is the only permission to change it. It lives in an
  HttpOnly cookie for `/dolazim`. `/dolazim/link/:token` moves it there from a link
  and redirects, so no page has it in its address.
- Changing the name or the way it is shown removes the approval. An approval covers
  only what the editor's page showed, not a change made since.
- Every connection sets `secure_delete`.
- "U kalendar" is a native popover, so the menu opens without JavaScript.

## Milestones

1. Sign-ups for one event time: rules, deletion, the public page, the editors' list.
2. Two passes over the look, after Tajib tried it. A third followed at the end.
3. A plan for "Događaj", reviewed from four angles.
4. The type, its rules and sign-ups for the whole event.
5. The form, "Pretvori u događaj" and the moving last day.
6. The editors' list, the page of an event and the menu.
7. Public cards, the filter, the homepage and shared links.
8. The checkbox and the public list with company.
9. Review, documentation, stories and full verification.

## Unexpected findings

- The secret link first lived inside the public layout. Its error page kept the
  address with the token, and that layout loads page statistics. The route moved
  out of the layout.
- A form left open for more than 15 minutes looked like spam to the honeypot. It now
  keeps the typed values and asks to send them again.
- "Odobri sve" could approve a name changed after the editor opened the list. The
  approval now covers only what the list showed.
- Printing in the dark theme used light ink, because the print rule never reached
  the page. Print now sets its own colors for every admin page.
- A list that showed 3 names beside "16 osoba" read like a mistake. Each name now says
  how many people come with it, and the last line counts those who are not listed.
- Deleting old names would have emptied an event whose date was removed, because "every
  date has passed" is also true without dates. The deletion now needs at least one date.
- The release before this one cannot read the new type. Its homepage and archive fail
  with P2023 as soon as one event exists. See Recovery.
- "Postavke" did nothing on an event whose date was removed. The page now leaves
  the button out.
- Buttons on the page of an event ran past a 320 px screen with text at 200%. The
  browser test measures it.
- In Safari's engine the calendar menu lost its border and shadow whenever it moved
  above its button. Both are now written out instead of coming from variables.
- The public list carried the id of each sign-up. Whoever sent that id with the listed
  name and number got the sign-up's secret link, because the server took it for a
  repeated form. The list no longer carries ids, and a test checks it.
- Publishing an event, or saving its sign-up settings, failed with a server error when
  another editor had deleted it. Both now say that it no longer exists. Saving, pinning
  or featuring a deleted post failed the same way, already before this change.
- The page of a post carried the number of people in its data while the public list was
  off, and the number of places on the sign-up page gave it away too. The first test for
  this looked only for names.
- Changing the type of a past event deleted its total, because only names that still
  exist counted as sign-ups.

## Validation evidence

From 2026-12-24:

- `npm run agent:verify` passed: 1,098 unit and integration tests, 124 browser
  tests, 14 production PWA tests, 398 Storybook tests and 11 screenshot tool
  tests, with lint, types, knip, documentation and architecture checks.
- A test reads the database file before and after the deletion. The name is there
  before and gone after. It fails without `secure_delete`. The test for the last
  places fails without the transaction.
- On a scratch database, the previous release failed with P2023 on an event and worked
  again after the statement in Recovery.
- The whole visitor path was walked through without JavaScript, and the editors' and
  visitors' paths in Chromium and in Safari's engine, in both themes.
- With text at 200% at 320 px, the event list, the page of an event, its forms and the
  sign-up page stay within the screen. A post page scrolls sideways there, because its
  older row with "Nazad na listu" and "Podijeli" does not wrap.
- Printing was checked with the browser's print mode, not on paper. Nothing was
  checked on a real phone.

## Recovery

The migration only adds tables. It converts no post, so a failed deployment goes back
without any step.

After the first event exists, the previous release cannot read it. The statement to run
before going back is in [reliability](../../RELIABILITY.md#failure-isolation-and-recovery).
Tell the board that this release has no page for sign-ups and does not delete old ones.

## Remaining work

1. Before the release, check production for posts of other types that hold a date. Such
   a post stays public, but the next edit asks to choose "Događaj" or remove the date.
2. The board reads the privacy text on the form and agrees who approves names and
   who enters people who call.
3. After deployment, try one sign-up on a real iPhone and Android phone, also from
   a link opened inside Viber, whose browser keeps its own cookies.
