import { Info } from "lucide-react";

import { Alert, AlertDescription } from "#app/components/ui/alert";
import { typedDays, type EventRowField } from "#app/features/posts/admin/post-event-form";
import { eventDays, type EventDays } from "#app/features/posts/post-event";
import type { AdminPostEvent } from "#app/features/posts/post-events.server";
import { movedLastDay, peopleLabel } from "#app/features/posts/signups/signup";
import { formatYmdWithWeekday, getTodayYmd } from "#app/lib/date";

/** The event as it is stored; a new one has nothing yet. */
export type SavedEvent = {
  events: AdminPostEvent[];
  /** `null` when it takes no sign-ups. */
  signups: { people: number; lastDay: string } | null;
};

/** What an editor should know before saving a changed date. Nobody is told about it automatically. */
export function MovedEventNote({ rows, saved }: { rows: EventRowField[]; saved: SavedEvent }) {
  const notes = movedEventNotes(rows, saved);

  return (
    <div role="status" className="empty:hidden">
      {notes.length > 0 ? (
        // The frame around it announces each new note, so the notice has no role of its own.
        <Alert role="none">
          <Info aria-hidden="true" />
          <AlertDescription>
            <p className="text-foreground font-semibold">Promijenili ste termin</p>
            {notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}

function movedEventNotes(rows: EventRowField[], { events, signups }: SavedEvent): string[] {
  const changed = rows.some((row) => isEditedEvent(row));

  return [
    ...(changed ? ["Provjerite i tekst i sliku, da piše isto."] : []),
    ...(signups
      ? signupNotes({ signups, from: eventDays(events), to: typedDays(rows), changed })
      : []),
  ];
}

function isEditedEvent(row: EventRowField): boolean {
  const { id, day, time, start, end, location } = row.getFieldset();

  return Boolean(id.value) && [day, time, start, end, location].some((field) => field.dirty);
}

function signupNotes({
  signups,
  from,
  to,
  changed,
}: {
  signups: NonNullable<SavedEvent["signups"]>;
  from: EventDays | null;
  to: EventDays | null;
  changed: boolean;
}): string[] {
  const moved = to !== null && (from?.startsOn !== to.startsOn || from.endsOn !== to.endsOn);
  const lastDay = to && movedLastDay({ ...signups, from, to, today: getTodayYmd() });
  const notes: string[] = [];

  if (signups.people > 0 && (changed || moved)) {
    notes.push(
      `Prijavljeno: ${peopleLabel(signups.people)}. Neće dobiti poruku o izmjeni, pa im javite.`,
    );
  }

  if (lastDay && lastDay !== signups.lastDay) {
    notes.push(`Novi rok za prijave: ${formatYmdWithWeekday(lastDay)}`);
  }

  return notes;
}
