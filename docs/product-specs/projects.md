# Projects

A project is a permanent page for a džemat undertaking that lasts months or
years, such as building a divanhana. It shows what is done, what comes next, how
much is confirmed and how people can help. News stays in ordinary posts.

## Independent settings

| Setting     | Values                                              |
| ----------- | --------------------------------------------------- |
| Visibility  | Nacrt, Objavljeno, Sakriveno                        |
| Work        | U pripremi, U toku, Privremeno obustavljen, Završen |
| Fundraising | Nije potrebno, Aktivno, Obustavljeno, Završeno      |
| Phase       | Planirano, U toku, Završeno                         |

None of them changes another. A project can collect money before work starts and
keep working after collecting ends.

## Visibility and address

- Only published projects appear on `/projekti`, the homepage, linked posts, the
  sitemap and in the navigation. The navigation link exists only while at least
  one project is published.
- A draft or hidden project returns not found with a generic title. Its photos
  need an admin session. Copies a browser or social network already cached
  cannot be recalled.
- Hiding or deleting a project never changes its posts.
- A draft needs only a name. Publishing needs the name, short description and
  full description, and a project visitors have seen cannot lose them.
- The address follows the name while the project is a draft, with `-2`, `-3`, and
  so on when it is taken. It locks at first publication, because printed QR codes
  and shared links depend on it.

## Money

- Editors confirm the whole amount collected so far, in KM, with the day it was
  confirmed. The form shows the current total, the new total and the difference.
- A lower or removed total needs an explicit confirmation. The date cannot be in
  the future. Changing only the goal keeps the date of the total.
- Every change adds an entry to a history with its editor and time. The history
  is visible only to editors. A form opened before another editor saved is
  refused, and saving the same values again adds nothing.
- Visitors see the latest total, its date and an approximate EUR value at the
  statutory rate of 1.95583 KM. With a goal they also see the percentage, rounded
  down, and a bar that stops at full width. Totals may pass the goal.
- The section is left out when no total is confirmed or fundraising is
  "Nije potrebno". Pausing or ending keeps the total and says so.
- A project with a confirmed amount in its history can be hidden but not deleted.

## Ways to help

- Editors enable each method separately: payment from Bosnia and Herzegovina,
  payment from abroad, and a personal donation to a contact person. An enabled
  method must be complete.
- Bank methods use an account of the project or the džemat's account from the
  contact page. The second follows every change there and disappears when the
  contact page hides the account.
- Domestic accounts are checked by their control digits and IBANs by their check
  digits. Changing a saved account needs an explicit confirmation.
- Visitors see payment details only while the project is published and
  fundraising is active. Every detail has a copy button.

## Phases, news and photos

- Phases have a name, a status, and an optional description and date. Several can
  be active at once. The date is a plan until the phase is completed. Editors
  reorder them with buttons.
- A post belongs to at most one project and can be linked from the post or from
  the project. Linking changes nothing else about the post and never sends a
  notification.
- Published linked posts are the project news, newest first, and add their photos
  to the gallery after the project's own.
- A linked sergija shows the project's current ways to help under its text. The
  sergija template leaves typed bank details out when a project is chosen. A
  linked sergija whose text still contains an account is marked for editors.
- A project has at most ten photos of its own. The first is the cover.

## Public pages

- The list has the filters Svi, Aktivni and Završeni. Aktivni includes every
  project that is not completed. Work under way comes first, then projects in
  preparation, paused and completed. The latest news decides within each group.
- "Zadnja novost" is the newest published post, confirmed amount or completed
  phase. Editing text does not count.
- The project page shows, in order: cover, name, short description and status,
  money, ways to help, description, progress, news, gallery. Empty sections are
  left out.
- Each section starts short, so all of them stay near the top: the first
  paragraph of a long description, the phases under way, the three newest posts
  and six photos. The rest opens in place.
- Without a phase under way, progress shows the next planned one, or the last
  one when all are finished. Up to three phases always show whole.
- Several ways to help start as closed rows, here and under a linked sergija. A
  single way is open from the start.
- The cover opens every photo of the page.
- The homepage shows up to three projects editors selected.
- Without published projects the list says what will appear there and links to
  posts. An empty filter links back to all projects.
- A project card shows the cover, or else the newest photo from the project's
  news.
- Reading works before JavaScript loads.
- "Podijeli", here and on posts and questions, opens the system share menu on
  touch devices. Elsewhere it offers Facebook, WhatsApp, Viber and copying the
  link.
- Editors can print a poster with a QR code for the public address, or download
  the code, after first publication.

## Acceptance evidence

- `tests/unit/projects/` owns amounts, forms, payment detail rules and ordering.
- `tests/integration/projects/` owns visibility, history, deletion, linking,
  payment details in posts and the scanned QR code.
- `tests/e2e/projects.spec.ts` owns the editor and visitor flows, reading without
  JavaScript and the navigation with five links.
- `tests/e2e/pwa/pwa-production.spec.ts` checks that payment details of a project
  and its sergija never reach browser storage.
