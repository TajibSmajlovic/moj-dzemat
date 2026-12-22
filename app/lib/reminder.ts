import { z } from "zod";

import {
  addDaysToYmd,
  formatDateTimeLong,
  siteDayOf,
  siteInstant,
  ymdWithYear,
} from "#app/lib/date";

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
  /** What the notification opens. */
  path: string;
  due: Date;
};

export type ClaimedReminders<T> = {
  claimed: { due: Date; outcome: T | "existing" | "skipped" }[];
  hasMore: boolean;
};

const SEND_SLOT: Record<Exclude<ReminderTiming, "none">, { daysBefore: number; hour: number }> = {
  previous: { daysBefore: 1, hour: 18 },
  same: { daysBefore: 0, hour: 9 },
};
// Annual rows search this many years ahead, enough to reach the next 29 February.
const YEARLY_SEARCH_YEARS = 8;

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
    const day = ymdWithYear(date, year);

    if (!day || alreadyDecided(day, yearly, decidedDays)) continue;

    const { daysBefore, hour } = SEND_SLOT[timing];
    const due = siteInstant(addDaysToYmd(day, -daysBefore), hour * 60);

    if (due > after) return due;
  }

  return null;
}

function alreadyDecided(date: string, yearly: boolean, decidedDays: readonly string[]): boolean {
  const occurrence = yearly ? date.slice(0, 4) : date;

  return decidedDays.some((day) => day.startsWith(occurrence));
}

/** The event day a reminder sent at `due` announces. */
export function reminderDay(due: Date, timing: ReminderTiming): string {
  return addDaysToYmd(siteDayOf(due), timing === "none" ? 0 : SEND_SLOT[timing].daysBefore);
}

/** Tells the editor when the chosen reminder will be sent, or why it will not be. */
export function reminderHint({
  date,
  yearly = false,
  timing,
  decidedDays = [],
  condition,
  now,
}: {
  date: string | undefined;
  yearly?: boolean;
  timing: ReminderTiming;
  decidedDays?: readonly string[];
  /** What else has to happen before the reminder can be sent. */
  condition?: string;
  now: Date;
}): string | undefined {
  if (timing === "none") return undefined;
  if (!date) return "Odaberite datum događaja.";

  const next = nextReminder(date, yearly, timing, now, decidedDays);

  if (next) {
    const sent = `Šalje se ${formatDateTimeLong(next)} po sarajevskom vremenu.`;

    return condition ? `${sent} ${condition}` : sent;
  }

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
    recursYearly || (date >= siteDayOf(now) && !alreadyDecided(date, false, decidedDays));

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
