import type { Prisma } from "#generated/prisma/client";

import { planPostEvents, type PostEventPlan } from "#app/features/posts/admin/post-event-plan";
import { toStoredEventTime } from "#app/features/posts/post-event";
import type { SubmittedPostEvent } from "#app/features/posts/post-event-schema";
import { remindersEnabled } from "#app/features/web-push/post-publication.server";
import { dateToYmd, ymdToUtcDate } from "#app/lib/date";
import { invariant } from "#app/lib/invariant";
import { FormError } from "#app/server/form-error.server";

export async function savePostEvents(
  tx: Prisma.TransactionClient,
  postId: string,
  submitted: SubmittedPostEvent[],
  now: Date,
) {
  const stored = await tx.postEvent.findMany({
    where: { postId },
    select: { id: true, day: true, reminder: true, nextReminderAt: true },
  });
  const plan = planPostEvents({
    stored: stored.map(({ day, ...event }) => ({ ...event, day: dateToYmd(day) })),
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
}

type PlannedEvent = Extract<PostEventPlan, { kind: "ok" }>["create"][number];

function eventData({ day, time, ...event }: PlannedEvent) {
  const date = ymdToUtcDate(day);

  invariant(date, "The form schema accepts only real calendar days");

  return { day: date, ...event, ...toStoredEventTime(time) };
}
