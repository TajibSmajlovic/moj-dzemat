import { z } from "zod";

import {
  dateToYmd,
  formatDateTimeLong,
  getSiteYmd,
  ymdToUtcDate,
  ymdWithYear,
} from "#app/lib/date";
import { DAY_MS, HOUR_MS } from "#app/lib/time";

export const ReminderTimingSchema = z.enum(["none", "previous", "same"]);
export type ReminderTiming = z.infer<typeof ReminderTimingSchema>;

/** One scheduled reminder, ready to be turned into a notification. */
export type DueReminder = {
  /** The row that owns the schedule. */
  id: string;
  title: string;
  /** The event's calendar day (YYYY-MM-DD), not the day the reminder is sent. */
  day: string;
  message: string;
  due: Date;
};

export type ClaimedReminders<T> = {
  claimed: { due: Date; outcome: T | "existing" | "skipped" }[];
  hasMore: boolean;
};

const SEND_HOUR: Record<Exclude<ReminderTiming, "none">, number> = { previous: 18, same: 9 };
// Annual rows search this many years ahead, enough to reach the next 29 February.
const YEARLY_SEARCH_YEARS = 8;

const localHour = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  hourCycle: "h23",
  timeZone: "Europe/Sarajevo",
});

/** The next Sarajevo send instant after `after`, or `null` when no occurrence is left. */
export function nextReminder(
  date: string,
  yearly: boolean,
  timing: ReminderTiming,
  after: Date,
  decidedDays: readonly string[] = [],
): Date | null {
  if (timing === "none") {
    return null;
  }

  const first = Number(date.slice(0, 4));
  const start = yearly ? Math.max(first, after.getUTCFullYear()) : first;
  const last = Math.min(9999, start + (yearly ? YEARLY_SEARCH_YEARS : 0));

  for (let year = start; year <= last; year++) {
    const event = ymdToUtcDate(ymdWithYear(date, year) ?? "");
    const due = event && sendInstant(event, timing);

    if (event && due && due > after && !alreadyDecided(dateToYmd(event), yearly, decidedDays)) {
      return due;
    }
  }

  return null;
}

function alreadyDecided(date: string, yearly: boolean, decidedDays: readonly string[]): boolean {
  const occurrence = yearly ? date.slice(0, 4) : date;

  return decidedDays.some((day) => day.startsWith(occurrence));
}

function sendInstant(event: Date, timing: Exclude<ReminderTiming, "none">): Date {
  const hour = SEND_HOUR[timing];
  // Both slots fall after the Sarajevo clock change, including on transition days.
  const probe = event.getTime() - (timing === "previous" ? DAY_MS : 0) + hour * HOUR_MS;

  return new Date(probe + (hour - Number(localHour.format(probe))) * HOUR_MS);
}

/** The event day a reminder sent at `due` announces. */
export function reminderDay(due: Date, timing: ReminderTiming): string {
  return dateToYmd(new Date(due.getTime() + (timing === "previous" ? DAY_MS : 0)));
}

/** Tells the editor when the chosen reminder will be sent, or why it will not be. */
export function reminderHint({
  date,
  yearly = false,
  timing,
  decidedDays = [],
  now,
}: {
  date: string;
  yearly?: boolean;
  timing: ReminderTiming;
  decidedDays?: readonly string[];
  now: Date;
}): string | undefined {
  if (timing === "none") return undefined;
  if (!date) return "Odaberite datum događaja.";

  const next = nextReminder(date, yearly, timing, now, decidedDays);

  if (next) return `Šalje se ${formatDateTimeLong(next)} po sarajevskom vremenu.`;

  return alreadyDecided(date, false, decidedDays)
    ? "Podsjetnik za ovaj datum je već obrađen. Neće se slati ponovo."
    : "Za ovaj datum više nema termina za slanje.";
}

type StoredReminder = {
  date: string;
  recursYearly: boolean;
  reminder: ReminderTiming;
  reminderMessage: string | null;
  nextReminderAt: Date | null;
};

export type ReminderPlan =
  | {
      kind: "ok";
      reminder: ReminderTiming;
      reminderMessage: string | null;
      nextReminderAt: Date | null;
      /** The schedule changed, so outstanding work for the old one is obsolete. */
      rescheduled: boolean;
    }
  | { kind: "unavailable" }
  | { kind: "slot-passed" };

export const REMINDER_ERRORS = {
  unavailable: "Podsjetnici nisu dostupni.",
  "slot-passed": "Vrijeme podsjetnika je prošlo. Odaberite drugi termin.",
} satisfies Record<Exclude<ReminderPlan["kind"], "ok">, string>;

/**
 * Decides the reminder an event keeps after a save. `submitted` is `null` when
 * the form had no reminder controls, which keeps the stored choice.
 */
export function planReminder({
  stored,
  submitted,
  date,
  recursYearly,
  schedulingEnabled,
  decidedDays = [],
  now,
}: {
  stored: StoredReminder | null;
  submitted: { reminder: ReminderTiming; reminderMessage: string | null } | null;
  date: string;
  recursYearly: boolean;
  schedulingEnabled: boolean;
  decidedDays?: readonly string[];
  now: Date;
}): ReminderPlan {
  const choice = submitted ?? {
    reminder: stored?.reminder ?? "none",
    reminderMessage: stored?.reminderMessage ?? null,
  };
  const { reminder } = choice;

  if (submitted && reminder !== "none" && !schedulingEnabled) {
    return { kind: "unavailable" };
  }

  const rescheduled =
    stored?.reminder !== reminder || stored.recursYearly !== recursYearly || stored.date !== date;
  const nextReminderAt = rescheduled
    ? nextReminder(date, recursYearly, reminder, now, decidedDays)
    : stored.nextReminderAt;
  // Only an upcoming event needs a slot; a past event keeps its choice without one.
  const upcoming =
    recursYearly || (date >= getSiteYmd(now) && !alreadyDecided(date, false, decidedDays));

  if (schedulingEnabled && reminder !== "none" && !nextReminderAt && rescheduled && upcoming) {
    return { kind: "slot-passed" };
  }

  return {
    kind: "ok",
    reminder,
    reminderMessage: reminder === "none" ? null : choice.reminderMessage,
    nextReminderAt,
    rescheduled,
  };
}
