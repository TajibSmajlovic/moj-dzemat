# Guides

A guide answers one practical question: who to call and what to prepare. The
guides and the [questions and answers](questions-and-answers.md) share one page,
`/vodic`, because both start from "how do I…".

## Public pages

- `/vodic` lists the published guides in the order editors set, then the answered
  questions and the question form. Without a published guide the page is only
  about questions and carries their name.
- `/vodic/:slug` shows who to call first, then the steps, and the day someone
  last confirmed them. Pressing anywhere on a contact calls it.
- The navigation says "Vodič" once a guide is published and "Pitanja" before
  that. It stays marked on the pages of single questions.
- One part of the homepage, "Vodič", lists up to four guides beside the latest
  answers and links to the question form. Until a guide is published, the
  homepage shows only the questions.
- `/pitanja-i-odgovori` redirects permanently to `/vodic` and keeps the page of
  questions. The addresses of single questions do not change.
- Drafts, hidden and unknown guides return not found.
- Reading works before JavaScript loads.

## Editing

- A new guide starts with its topic: a death, a wedding, an akika, enrolling a
  child in the mekteb, the membership fee, or another topic with an empty form.
  A prepared topic that already has a guide moves to a list below, which opens
  that guide. The guide remembers its topic when its title changes, and deleting
  the guide makes the topic available again.
- Rules and prices differ between communities. Prepared texts mark every such
  place with `[Dopuniti: …]` and never contain a number or a rule that was not
  confirmed.
- A draft needs only a title. Publishing needs a short description, the text, no
  remaining `[Dopuniti` mark, and the day someone responsible confirmed the
  content. A published guide cannot lose them.
- Editors tick who visitors should call. The list is the one from the
  [contact page](administration.md#contact-and-community-information), and only
  contacts with a number can be ticked. A prepared text ticks the people it
  mentions. A missing person or number can be added without leaving the guide;
  such a contact is not on the contact page unless the editor chooses so.
- The form reminds the editor to ask the person before their number becomes
  public. Numbers live only in the database.
- The address follows the title until the first publication and then never
  changes.
- Editors can preview, hide, reorder and delete guides. Deleting asks first. The
  contacts stay.

## Acceptance evidence

- `tests/unit/guides/guide-schema.test.ts` owns what publishing requires,
  including that no prepared text can be published as it is.
- `tests/integration/guides/guides.server.test.ts` owns visibility, addresses,
  chosen contacts, topics, order, and the redirect.
- `tests/integration/admin/admin.kontakt.server.test.ts` owns the shared contacts.
- `tests/e2e/guides.spec.ts` owns the visitor and editor flows on a phone and
  reading without JavaScript.
