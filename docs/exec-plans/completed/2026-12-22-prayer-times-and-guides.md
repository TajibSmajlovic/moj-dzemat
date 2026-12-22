# Show the mosque's own prayer times and answer common questions with short guides

Status: completed
Updated: 2026-12-22
Owner: Claude (agent), with product decisions from Tajib

One pull request with two features, on top of the
[projects work](2026-12-22-projects.md).

## Acceptance criteria

- [x] 1. The homepage shows the times an editor entered for sabah, džuma, teravija and the Bajram prayer, each only while it applies, at every width with its name.
- [x] 2. Editors publish guides with contacts and steps, starting from prepared texts. No guide is public before an editor checks and publishes it.
- [x] 3. Guides and questions share one page. Every old link still works.
- [x] 4. Until something is entered or published, visitors see what they see today.
- [x] 5. The strip and the guides work on a phone and a computer, in both themes and without JavaScript.
- [x] 6. `npm run agent:verify` passes and the owning documents describe the shipped behavior.
- [x] 7. After the projects work merges, this branch contains only its own changes and the check passes again.
- [x] 8. The improvements proposed after the merge are done or declined by Tajib.
- [x] 9. Guides choose who to call from the contacts on the contact page, and a changed number is right in every guide at once.
- [x] 10. The admin page Kontakt shows all contacts and parts on one screen. Everything saved before stays, shown or hidden as it was.
- [x] 11. A new guide starts with its topic, and a topic that has a guide opens that guide.

## Decisions from Tajib, 2026-12-22

- **Times are typed, not calculated.** Sabah is one agreed time. Džuma is at 12 in winter and 13 in summer. Teravija is announced separately, so it is optional.
- **No iftar countdown, Ramadan table or vaktija data.**
- **A strip under the header**, chosen from three designs. It names itself on phones too.
- **Guides join the questions** in one place in the navigation.
- **First topics:** a death, a wedding, an akika, the mekteb and the membership fee.
- **The guide for a death shows two contacts,** the imam and the board.
- **One list of contacts for the whole site.** Guides tick people from it. Each of the next three designs was chosen from two or more sketches.
- **Kontakt is an overview** with a small form for each part, instead of one long form.
- **Contacts in a guide are quiet rows,** chosen from four designs. Two filled buttons were the strongest thing on the page, above the title and the steps, while the contact page shows the same people calmly.
- **Topics are cards.** The ones that have a guide move to a separate list, "Već napravljeno", with their state.
- **The question form explains itself in one sentence,** chosen from three designs. Two cards with notes about sending stood above the answers and repeated what the form already said.
- **On a phone the question form fills the screen.** A sliver of the page stays above it, so it still reads as a layer that closes. The browser does not tell CSS about the keyboard, so `useKeyboardHeight()` keeps the send button above it.

## Decisions made while building

- **The strip is only on the homepage.** On other pages it would push down what the visitor came to read.
- **Times wrap below the name instead of scrolling.** With a moving text a visitor has to wait for one prayer.
- **The Bajram prayer appears seven days ahead.**
- **A contact can stay off the contact page**, because the number for a death can differ from the public one. This replaced the first design, where every guide kept its own copy of the numbers.
- **A guide remembers its topic** in its own column. Its title and address can change, so neither can tell which topic it covers.
- **A contact used in a guide keeps a number.** Without that rule, clearing a number on one page would silently remove a contact on another.
- **A mark in the text blocks publishing.** `[Dopuniti: …]` is visible to the editor and cheap to check. A separate list of missing fields would have to follow every edit of the text.
- **`navigation` replaced `showProjects`** on the header and the sign-in pages, so a page cannot pass one of the two flags and forget the other.
- **Shared instead of copied:** reordering of rows, formatted text, call links, simple form inputs, the draft and published note, and the date and clock fields moved out of posts, projects and contact. Their behavior does not change, except that a call link now drops the "(0)" of an international number.
- **Publishing rules sit on the fields they check.** Zod skips a rule for the whole form while any field is invalid, so an empty contact used to hide everything else that was missing.

## Starting state, verified 2026-12-22

- The live contact page shows only an e-mail address, and no question has a published answer.
- Marriage rules differ between communities. The rules of Medžlis Visoko were not found online.

## Milestones

| #   | Work                                                               | State |
| --- | ------------------------------------------------------------------ | ----- |
| 1   | Shared pieces, schema and migration                                | Done  |
| 2   | Prayer times: rules, admin form, strip                             | Done  |
| 3   | Guides: rules, admin pages, prepared texts, public pages           | Done  |
| 4   | Questions moved into the guide page, redirect, navigation, sitemap | Done  |
| 5   | Tests, stories, documents                                          | Done  |
| 6   | Full verification                                                  | Done  |

## Findings

- A page about a question linked back to the top of the list, which now starts with guides. These links open the questions, and "Postavi još jedno pitanje" opens the form.
- A review of the finished code found four faults, each fixed with a test that failed before: formatting or a hard space inside `[Dopuniti: …]` let an unfinished guide be published, "+387 (0)61…" became a number that cannot be dialed, typing in one field hid the errors of a refused publication, and so did adding a contact.
- The project form also hid the errors of a refused publication, while typing and beside an empty name. Both forms now share `usePublishAttempt()`, and the project rules moved onto their fields too.

- A second review found that the guide form restarted whenever its list of chosen contacts changed, so moving or deleting a contact on the contact page took away text that was not saved. Only a save of the guide restarts it now.
- On a real iPhone browser the page zoomed in when someone tapped the question field, because its text was smaller than 16 px, and a form stretched over the whole screen hid its send button behind the keyboard.

- One full run failed on the prayer times form, and the cause was in the product. If someone typed while React was drawing the form again, Conform stopped following the fields that another component read from a prop. The next save then moved the focus to the missing day without saying what was wrong. The payment details of a project, the confirmations of a changed account or a lower amount, and the title and events of a post had the same fault. These components now read their fields with `useOwnField()`, and `tests/unit/forms/typing-while-drawing.test.tsx` types into the real forms while they are drawn.

- Improvements Tajib approved after the merge: a reminder when sabah has not been looked at for 60 days, every error at once in the form for a new amount, and one homepage section for guides and questions, chosen from two designs. Until a guide is published the homepage keeps its section with questions, so criterion 4 still holds.

## Validation evidence

`npm run agent:verify` passed on 2026-12-22, on top of the merged projects work: 880 unit and integration tests, 106
browser tests, 13 production PWA tests, 298 Storybook tests, 10 visual review checks, types, lint,
formatting, unused code, architecture, documentation and the runtime smoke test.

The password reset test failed once in nine full runs, on a busy computer. The cause is unknown. The
leaked-password service is not enough to explain it: the app stops waiting for it after two seconds, the test waits
five, and the test passed five times in a row with a service that never answers.

The smoke test failed in two of the first seven full runs while it opened `/vodic`. The browser sent nothing
for 31 seconds and continued only when the test took its screenshot. The cause is unknown. The page
opened 47 more times under load, on warm and freshly started servers, without a stall and as fast
as `/objave`.

- The homepage, the guide list and a guide were inspected at 320, 390, 820 and 1280 px in both
  themes. None overflowed horizontally or logged a browser error.
- The strip was measured with two, three and four prayers at 320, 360, 390 and 1280 px. It is 37 px
  high in one row and 103 px at most, with four prayers at 320 px.
- The contact migration ran on three starting states: every field filled, only the board, e-mail and
  office hours like the live page, and an empty database. Hidden parts stayed hidden, the list of
  board members kept its lines, and SQLite reported no integrity or foreign key errors.
- The contact page, the topics and the guide form were inspected at 320, 390 and 1280 px, on a phone
  also in the dark theme. Adding a contact from a guide keeps the typed text, leaving asks about
  unsaved changes, and closing the side panel returns the keyboard to the opened row.
- With JavaScript disabled, the times, the steps and the call buttons are readable.
- Hiding a guide kept text the editor had not saved, and its address returned 404.

## Recovery

The first migration only creates tables. The second one copies the imam, the board and the phone of
the džemat into contacts and then drops their old columns, so the previous version of the
application cannot run on the migrated database. Copy the database before deploying; going back
means restoring that copy. A guide published by mistake is hidden from its page. Emptying a time
removes it from the homepage.

## Remaining work

- If the smoke test stalls again, record which requests the browser is waiting for.
- The imam and Medžlis Visoko fill the `[Dopuniti: …]` places. The features do not depend on it.
