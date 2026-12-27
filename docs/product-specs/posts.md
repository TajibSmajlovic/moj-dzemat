# Posts

Posts are the main public publishing unit. Trusted editors create and manage
them; everyone can read published posts without an account.

## Public behavior

- Public lists, detail pages, sitemap entries, featured content, and offline
  capture include only posts with `status = published`.
- The public archive can filter by the six canonical types: `dogadjaj`,
  `obavijest`, `smrtovnica`, `sergija`, `hutba`, and `price`.
- Pinned posts sort before other posts, then newer publication, creation, and id
  values provide deterministic order.
- A featured or pinned post can have a last day. It keeps the highlight through
  that whole day in Europe/Sarajevo. After it, the post leaves the featured
  section and sorts by its publication date. Its URL, content, and publication
  date do not change, and nothing is sent. Each read compares the last day with
  today, because no job can run at midnight while the idle Machine is suspended.
- At most five published featured posts appear in the featured collection.
  Multiple items share one background. The eight-second rotation starts paused
  with reduced motion and stops on focus or manual navigation. A single item
  has no playback controls.
- The homepage previews six posts. Older posts remain available in the archive.
  Below them come the [projects](projects.md#public-pages) editors selected, the
  [upcoming list](#event-times) and the [guides with the latest
  answers](guides.md#public-pages).
- A post card crops its photo to fill the full width. A portrait obituary poster
  stays whole, because cropping it could hide the name. The post page always
  shows the whole poster.
- Every post card, with or without a photo, shows its type in the top right corner
  and "Na vrhu" in the top left. "Završeno" on a past event takes the free left
  corner, or stands beside the type when the event is also "Na vrhu".
- Media lightboxes contain keyboard focus, support arrow-key navigation, and
  restore focus to the opener when closed. They lock background scrolling, stay
  above the announcement bar, and close with Escape or the close control.
  Zoomed photos scroll within the viewer. At normal scale, swipe horizontally
  between photos or down to dismiss.
- Archive pagination uses progressive "Učitaj više" links, revealing twelve more
  posts at a time. Invalid page values are treated as page one without a
  redirect. A page beyond the end of a nonempty archive redirects to its last
  page. An empty archive stays on the requested URL. Each real unfiltered page
  has its own canonical and sharing URL. The first page omits the page number.
  Filtered views stay out of the index and point to the base archive.
- A missing, draft, or unpublished slug returns a not-found response.
- An authenticated editor viewing a public detail page may see an edit action
  and editorial pinned status. Those controls never grant authorization by
  themselves.
- Public detail pages provide canonical, social, article, and breadcrumb
  metadata. Search, sharing and Article descriptions use the same text. Obituaries
  identify the post and show the recorded dženaza or a labeled publication date.
  Embedded videos have no video metadata without a verified upload date.

## Editorial behavior

- A post has a unique 3 to 80 character lowercase slug made from letters,
  numbers, and hyphens.
- Titles are 3 to 200 characters. Bodies are required and limited to 50,000
  characters before canonical sanitization.
- Editors may save a draft or publish, pin, feature, attach up to three images,
  and attach up to three supported YouTube videos.
- Turning on "Istaknuto" or "Na vrhu" asks how long: 7 days, 30 days (offered
  first), a chosen date, or no limit. The last day is shown before saving. Seven
  days means today plus seven. The two highlights have separate last days, and
  the second one turned on starts from the first one's choice.
- The post list asks the same question before it turns a highlight on, turns it
  off with one click, and shows each running highlight with its last day. A
  highlight without a limit shows only its name.
- Publishing from the list or the preview asks first and says when subscribers
  will be notified, because a sent notification cannot be taken back.
  Hiding asks too, because publishing again gives a new date. When two editors
  make the same choice, the second one changes nothing.
- The date the editor saw is what is saved, so later edits do not extend it. An
  expired highlight reads as off in the list and the form. A draft's last day
  counts from the save, not from its later publication.
- Images accept optional alt text up to 160 characters. Upload safety and
  normalization are owned by [SECURITY.md](../SECURITY.md#content-and-upload-safety).
- Creating or transitioning a draft to published stamps `publishedAt` with the
  actual publication time. Ordinary edits to an already published post do not
  make it look newly published.
- Slug uniqueness and post, image, alt-text, and video changes are one database
  transaction. A conflict or media failure cannot leave a partial update.

## Events

Whatever people come to on a certain day is a "Događaj": an iftar, a lecture, a trip.
A day that is only marked, such as Bajram, is an
[important date](administration.md#important-dates). Everything else is an ordinary
post.

| Type                             | Dates                             | Sign-ups |
| -------------------------------- | --------------------------------- | -------- |
| Događaj                          | up to ten, one needed to publish  | optional |
| Smrtovnica                       | one, optional, shown as "Dženaza" | no       |
| Obavijest, hutba, sergija, priča | none                              | no       |

- An event without a date stays a draft. Its last date cannot be removed while it is
  public.
- A new obavijest offers "Pretvori u događaj", which keeps everything typed so far.
- A post of a type without dates can still hold one from before events had their own
  type. The date stays public, and the form asks to remove it or to choose "Događaj".
  Nothing is dropped silently.
- An event that people signed up for cannot become another type, also after their names
  are deleted.

### For editors

- "Događaji" in the admin menu lists every event: "Neobjavljeno", "Naredni" with the
  soonest first, and "Prošli" by year. A row says how many people signed up and how
  many names wait for a decision. The number in the menu counts those names too.
- Each event has a page with its state, its dates, its actions and its
  [sign-ups](#event-sign-ups). Saving an event always leads there.

### For visitors

- A card, the featured section and a project's news show the day of an event instead
  of the day it was published. A past event is marked "Završeno".
- The filter "Događaji" shows "Naredni", the soonest first, and then "Prošli", the
  latest first. The homepage list links there once an event is public.
- A shared link and the description for search engines start with the day, the time and
  the place.

## Event times

An editor enters the date once and never repeats it under important dates.

- An event time has a calendar day, an optional place up to 160 characters, and one
  kind of time: a Sarajevo clock start with an optional end, after a named prayer, or
  not stated.
- A prayer time is always shown by its name. It never becomes a clock time, on
  the site or in a calendar.
- "Još jedan termin" copies the last row to the following day, without its reminder.
- An end must be later than the start. An event that runs past midnight leaves
  the end empty.
- A day that the editor enters now must not be in the past. A saved past day
  never blocks editing its post.
- Changing a saved event time asks the editor to check the text and the photo,
  which can still show the old one.
- The homepage list "Događaji i važni datumi" merges event times with
  [important dates](administration.md#important-dates) for the 12 months starting
  today. A post appears once, at its next event time, and names its later days.
  Four rows are visible and "Prikaži još" opens the rest.
- An event time leaves the list the day after it takes place. The post page keeps
  it, marked "Završeno".
- "U kalendar" offers a Google Calendar link and an `.ics` file, because
  Google's phone app does not open calendar files. A clock time is saved as that
  Sarajevo hour. Any other time is saved as a whole day, with the prayer in the
  title. The entry links back to the post, since a saved entry does not follow
  later changes.
- Drafts expose no event time in the list, on a page or as a file. The list and
  the file are never cached.
- Each event time can have one reminder for subscribers who chose "Podsjetnici
  na događaje": 18:00 the day before or 09:00 on the day, Sarajevo time. It
  starts off, and the form shows it only when the [reminder clock](../design-docs/web-push.md#optional-reminder-clock)
  is configured. The reminder names the day, time and place and opens the post.
- The reminder follows its event to another day. A chosen time that has already
  passed asks for another choice. Hiding the post, removing the event or moving
  it to another day stops a reminder that is still waiting to be sent. A post
  that is still a draft at the chosen time, or is published after it, sends none.
- The post says when and where right under its title, and right below that is what a
  visitor can do about it: sign up, see who comes and save the day. None of it is
  repeated after the text.
- With several dates, each has its own "U kalendar". A place that all the dates share is
  said once.

## Event sign-ups

An event can take sign-ups, so the board knows how many people to expect. One sign-up
covers the whole event, also when it has several dates. Two iftars for which people
sign up separately are two events. Visitors need no account and leave no phone or email.

### What editors do

- "Primaj prijave" in the form for a new event, or "Uključi prijave" on its page, asks
  for the last day, which starts at the day before the event or at today when that has
  passed, an optional number of places and "Javni spisak imena", which is off at first. Later the rules change only
  on the page of the event. Past events cannot turn sign-ups on.
- The page shows how many people come and how many places are taken, the full names that
  wait for approval, and everyone, with names that appear twice. A person opens in a
  side panel, where an editor corrects or deletes the sign-up. Editors add people
  who called, also past the last place or after the end. Only the person who signed up
  chooses how the list names them. An editor can refuse a full name or take someone off
  the list.
- "Zatvori prijave" stops sign-ups at once, and saving the event does not reopen
  them. The list and a poster with a QR code can be printed.
- When the event moves, the last day keeps its distance from the start and never passes
  the last date. The form shows the new last day before saving. Nobody else is told,
  because no contact is stored, so the form asks the editor to let people know.
- Sign-ups can be turned off only while there are none. Deleting an event says how many
  people it affects.
- A sign-up or a rule that changed after an editor opened it is not overwritten. The form
  keeps what was typed and asks the editor to open it again.

### What visitors do

- "Dolazim" on the page of the event and in the homepage list, and "Prijavite dolazak" in
  the filter "Događaji", open the sign-up page. It asks for a name and one
  number of people, 1 to 10, and works without JavaScript.
- Sign-ups are open through the whole last day in Europe/Sarajevo. A full, closed
  or past event says so. When a place is freed, sign-ups open again.
- The browser remembers its sign-ups for a year. In it, the visitor can change or
  cancel them and sign up someone else. A secret link opens a sign-up on another
  device. After the end, people can correct the name, come with fewer people or
  cancel.
- Sign-ups never exceed the places, also when two people take the last ones at
  the same moment. Sending a form twice saves one sign-up. A refused form keeps
  what was typed.

### Names

- With the public list on, the form has the checkbox "Stavite me na javni spisak", off at
  first. Checking it offers "Samo inicijali" (preselected) and "Puno ime". Initials keep
  the letters "dž", "lj" and "nj" whole.
- Initials are public at once. A full name waits for an editor, and until then the list
  shows initials. A changed name needs a new approval, and an approval covers only the
  name the editor saw.
- Beside each name the list says how many more people come with it, such as "A. H. + 2",
  and at the end how many are not on the list. The numbers always add up to the total.
- With the list on, the post and the sign-up page also say how many people come. The
  list is public until the event is over. Its page is not indexed.
- Turning the list on later adds nobody who has already signed up.
- Sign-ups are deleted seven days after the last date of the event. Their total stays.
  [SECURITY.md](../SECURITY.md#event-sign-ups) owns the details.

## Projects

A post can belong to one project, chosen in the post settings or on the project
page. Its public page then links to the project while the project is published,
and a sergija also shows the project's current ways to help. The rules live in
[the project specification](projects.md#phases-news-and-photos).

## New post templates

- A new post starts with its type: `/admin/objave/nova` asks what is being
  published, and `?vrsta=<type>` opens the form for that type. Every type
  except smrtovnica starts as a draft. All six types follow the same
  [notification rules](#notification-contract).
  - Smrtovnica: the title `Rahmetli `, a body with only the El-Bekare 156 ayah
    and its translation, and **Objavi odmah** checked.
  - Hutba: the title `Hutba - `.
  - Sergija: an "Uplate" block with the bank details from the contact
    settings, only when an account is set and shown publicly. A sergija for a
    project starts without it.
  - Događaj: the first date with the mosque as its place.
  - Obavijest and priča: an empty form.
- Every template value is a suggestion. A template or a photo reading fills a
  field only while the editor has not changed it or it is blank. Switching the
  type replaces only values that still come from the old template.
- A title that is still only the template start, such as `Hutba - `, is refused
  with "Dopunite naslov."
- The address follows the title until the editor types one, then stays as
  typed; "Napravi iz naslova" makes it follow again. Text in brackets is left
  out, and `rođ.` becomes `rod`. When a followed address is taken, the server
  adds `-2`, `-3`, and so on; an address the editor typed is never changed and
  a conflict is reported on the field.
- The save button names its consequence: "Objavi" when the post goes live,
  "Sačuvaj" for a draft, and "Sačuvaj izmjene" when editing. A line beside the
  button says whether subscribers are notified now, once the draft is
  published, or not at all.
- Photos are added from the picker, by dropping, or by pasting an image. New
  photos accumulate up to three, can be removed before saving, and refused files
  say why: an unsupported format, more than 15 MB, more than three photos, or
  more than 19 MB of new photos together. Here 1 MB is 1024 × 1024 bytes, the
  MiB that [SECURITY.md](../SECURITY.md#content-and-upload-safety) uses.

## Reading photos

- Reading runs in the editor's browser with tesseract.js and the Bosnian
  language data. No photo or text leaves the browser for reading, and nothing
  is paid for. The reader is only on admin pages. The reasons are recorded in
  [Photo reading in the editor's browser](../design-docs/photo-reading.md).
- On an obituary, the first photo is read as soon as it is added. The name is
  taken from the line after the announcement words, with the father's name in
  brackets, and fills the title (`Rahmetli <name>`), the address, and the
  photo description while those fields are untouched. Each filled field shows
  "Sa slike – provjeri" until the editor changes it. Replacing or removing the
  photo discards a reading still in progress.
- On other types, "Prepiši tekst sa slike" adds the text of the first new
  photo to the end of the body, one paragraph per block of text, and fills the
  title from the largest line only when the title is empty.
- A failed reading says so and leaves every field as it was.

## Notification contract

When sending is enabled, new posts start with **Pošalji obavijest** checked
for every post type. Changing type keeps the editor’s choice. Existing drafts
keep their saved value. Unchecking the box opts out for this post.
Retrying the same create form returns the original post. A new form may
publish another post with the same title.

An obituary goes to subscribers of "Smrtovnice" with the title `Smrtovnica:
<naslov>`. Every other type goes to "Novosti iz džemata" with its own title.
The text is the post's next event time, or else the start of the post. An
obituary without an event time says "Detalji su u objavi.", because every
obituary opens with the same ayah.

Only the first transition to published can make a Web Push decision. The
decision is recorded permanently as queued or skipped. Editing, unpublishing,
deleting, or republishing cannot generate a second notification. Delivery
failure cannot roll back successful publication. Detailed retry and incident
behavior lives in [the Web Push guide](../design-docs/web-push.md#editorial-rules).

## Offline contract

After an online published detail page renders, the browser may retain a
text-only normalized snapshot, including its event times. Images and videos remain online-only. A saved
copy may remain after the source post is unpublished and must identify itself as
a saved copy. The full privacy and eviction rules live in
[the PWA guide](../design-docs/pwa-runtime-and-recovery.md#runtime-and-offline-data-boundaries).

## Acceptance evidence

- Unit tests own schema, type, video, excerpt, and sanitizer edge cases.
- Integration tests own public visibility, archive loader, and admin persistence
  contracts.
- `tests/e2e/posts.spec.ts` owns editor workflows.
- `tests/e2e/post-templates.spec.ts` owns type templates, the address, new
  photos, and photo reading, with posters rendered at test time from fictional
  text. `tests/e2e/pwa/admin-photo-reading.spec.ts` reads a photo under the
  production policy and checks that public pages never load the reader.
- `tests/e2e/post-events.spec.ts` owns entering events, turning an obavijest into one,
  and finding, opening and saving an event without JavaScript.
- `tests/e2e/event-signups.spec.ts` owns signing up without JavaScript, changing
  devices, approving a name and printing the list.
- `tests/e2e/responsive.spec.ts` owns the homepage preview and mobile content order.
- `tests/e2e/public-objave.spec.ts` covers pagination, prefetching visible
  cards, repeated taps and retrying a post after losing the connection.
- `tests/e2e/post-media.spec.ts` owns image lightbox focus and keyboard
  navigation.
- `tests/e2e/server-rendering.spec.ts` owns initial reading and navigation without
  JavaScript, including featured posts and delayed hydration.
- `tests/e2e/seo.spec.ts` and the PWA suite own metadata and offline behavior.
