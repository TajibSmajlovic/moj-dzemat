import type { Prisma } from "#generated/prisma/client";

import { planPostEvents, type PostEventPlan } from "#app/features/posts/admin/post-event-plan";
import { eventDays, toStoredEventTime, type EventDays } from "#app/features/posts/post-event";
import type { SubmittedPostEvent } from "#app/features/posts/post-event-schema";
import { remindersEnabled } from "#app/features/web-push/post-publication.server";
import { dateToYmd, storedDay } from "#app/lib/date";
import { FormError } from "#app/server/form-error.server";

/** Saves the dates of a post and returns the days it covered before and covers now. */
export async function savePostEvents(
  tx: Prisma.TransactionClient,
  postId: string,
  submitted: SubmittedPostEvent[],
  now: Date,
): Promise<{ from: EventDays | null; to: EventDays | null }> {
  const rows = await tx.postEvent.findMany({
    where: { postId },
    select: { id: true, day: true, reminder: true, nextReminderAt: true },
  });
  const stored = rows.map(({ day, ...event }) => ({ ...event, day: dateToYmd(day) }));
  const plan = planPostEvents({
    stored,
    submitted,
    schedulingEnabled: remindersEnabled(),
    now,
  });

  if (plan.kind === "refused") {
    throw new FormError(plan.refusals[0]?.message ?? "Provjerite termine.", {
      fieldErrors: Object.fromEntries(
        plan.refusals.map(({ row, field, message }) => [`events[${row}].${field}`, [message]]),
      ),
    });
  }

  await tx.postEvent.deleteMany({ where: { postId, id: { in: plan.deleteIds } } });

  for (const { id, event } of plan.update) {
    await tx.postEvent.update({ where: { id, postId }, data: eventData(event) });
  }

  await tx.postEvent.createMany({
    data: plan.create.map((event) => ({ postId, ...eventData(event) })),
  });

  return { from: eventDays(stored), to: eventDays(submitted) };
}

type PlannedEvent = Extract<PostEventPlan, { kind: "ok" }>["create"][number];

function eventData({ day, time, ...event }: PlannedEvent) {
  return { day: storedDay(day), ...event, ...toStoredEventTime(time) };
}
