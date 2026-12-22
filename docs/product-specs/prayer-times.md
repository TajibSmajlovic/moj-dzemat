# Prayer Times

A strip under the header of the homepage shows the congregational prayers whose
time only this mosque decides. Everything else is in the vaktija people already
use, so the app does not repeat it, calculate it, or fetch it.

## What visitors see

- **Sabah** has one time, agreed by the community. It applies until an editor
  changes it.
- **Džuma** has a winter and a summer time. The next Friday decides which one is
  shown, because the clocks change between two Fridays.
- **Teravija** appears from the first to the last one an editor entered.
- **Bajram-namaz** appears with its day, from seven days before it through the
  day itself.
- A prayer without a time is left out. Without any there is no strip.
- The name "Namazi u džamiji" is visible at every width. When the times do not
  fit beside it, they move below it. Nothing moves by itself, so no one has to
  wait for a time to come round.

## Editing

`/admin/namazi` holds one form and shows what visitors see today. Fields that
mean nothing alone are required together: both times of džuma, the time and both
days of teravija, and the time and day of the Bajram prayer. A saved change is
visible on the next page load.

The page says when the times were last saved. After 60 days with a time for
sabah, the page and a dot in the admin menu ask an editor to look at it again,
because sabah moves with the sunrise. Saving clears the reminder, also when
nothing changed. Visitors keep seeing the time.

Editors enter the times. The app never suggests one, because the published times
are for Sarajevo and the imam confirms the local ones.

## Acceptance evidence

- `tests/unit/prayer-times/` owns which prayer is shown on which day and what an
  incomplete entry asks for.
- `tests/integration/admin/admin.namazi.server.test.ts` owns saving, the
  homepage result and the reminder.
- `tests/e2e/prayer-times.spec.ts` owns the editor flow and the narrow phone.
