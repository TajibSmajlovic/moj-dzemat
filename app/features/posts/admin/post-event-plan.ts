import type { SubmittedPostEvent } from "#app/features/posts/post-event-schema";
import { getSiteYmd } from "#app/lib/date";
import { planReminder, REMINDER_ERRORS, type ReminderTiming } from "#app/lib/reminder";

type StoredPostEvent = {
  id: string;
  day: string;
  reminder: ReminderTiming;
  nextReminderAt: Date | null;
};

type PlannedPostEvent = Pick<SubmittedPostEvent, "day" | "time" | "location"> &
  Pick<StoredPostEvent, "reminder" | "nextReminderAt">;

type Refusal = { row: number; field: "day" | "reminder"; message: string };

export type PostEventPlan =
  | {
      kind: "ok";
      create: PlannedPostEvent[];
      update: { id: string; event: PlannedPostEvent }[];
      deleteIds: string[];
    }
  | { kind: "refused"; refusals: Refusal[] };

const PAST_DAY_MESSAGE = "Datum je prošao. Provjerite godinu.";

/**
   What saving the submitted rows does to the stored ones. A row that keeps
   its id is updated in place, because visitors' calendars know the event by
   it. An id the post does not have, such as one another editor just removed,
   becomes a new row, so it can never reach another post's event.

   A past day is refused only when the editor sets it now. It is almost
   always a wrong year, while old events must not block editing their post.
   A reminder is refused when its send time has already passed.
 */
export function planPostEvents({
  stored,
  submitted,
  schedulingEnabled,
  now,
}: {
  stored: StoredPostEvent[];
  submitted: SubmittedPostEvent[];
  schedulingEnabled: boolean;
  now: Date;
}): PostEventPlan {
  const storedById = new Map(stored.map((event) => [event.id, event]));
  const refusals: Refusal[] = [];
  const create: PlannedPostEvent[] = [];
  const update = new Map<string, PlannedPostEvent>();

  for (const [row, { id, reminder, ...event }] of submitted.entries()) {
    const known = id === null || update.has(id) ? undefined : storedById.get(id);

    if (event.day < getSiteYmd(now) && known?.day !== event.day) {
      refusals.push({ row, field: "day", message: PAST_DAY_MESSAGE });
      continue;
    }

    const plan = planReminder({
      stored: known
        ? { ...known, date: known.day, recursYearly: false, reminderMessage: null }
        : null,
      submitted: reminder && { reminder, reminderMessage: null },
      date: event.day,
      recursYearly: false,
      schedulingEnabled,
      now,
    });

    if (plan.kind !== "ok") {
      refusals.push({ row, field: "reminder", message: REMINDER_ERRORS[plan.kind] });
      continue;
    }

    const planned = {
      ...event,
      reminder: plan.reminder,
      nextReminderAt: plan.nextReminderAt,
    };

    if (known) update.set(known.id, planned);
    else create.push(planned);
  }

  if (refusals.length > 0) return { kind: "refused", refusals };

  return {
    kind: "ok",
    create,
    update: [...update].map(([id, event]) => ({ id, event })),
    deleteIds: stored.flatMap(({ id }) => (update.has(id) ? [] : id)),
  };
}
