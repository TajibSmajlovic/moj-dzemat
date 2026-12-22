import type { Prisma } from "#generated/prisma/client";

import { planPostEvents } from "#app/features/posts/admin/post-event-plan";
import { toStoredEventTime } from "#app/features/posts/post-event";
import type { SubmittedPostEvent } from "#app/features/posts/post-event-schema";
import { dateToYmd, getTodayYmd, ymdToUtcDate } from "#app/lib/date";
import { invariant } from "#app/lib/invariant";
import { FormError } from "#app/server/form-error.server";

const PAST_DAY_MESSAGE = "Datum je prošao. Provjerite godinu.";

export async function savePostEvents(
  tx: Prisma.TransactionClient,
  postId: string,
  submitted: SubmittedPostEvent[],
) {
  const stored = await tx.postEvent.findMany({
    where: { postId },
    select: { id: true, day: true },
  });
  const plan = planPostEvents({
    stored: stored.map(({ id, day }) => ({ id, day: dateToYmd(day) })),
    submitted,
    todayYmd: getTodayYmd(),
  });

  if (plan.kind === "past") {
    throw new FormError(PAST_DAY_MESSAGE, {
      fieldErrors: Object.fromEntries(
        plan.rows.map((row) => [`events[${row}].day`, [PAST_DAY_MESSAGE]]),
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

function eventData({ day, time, location }: Omit<SubmittedPostEvent, "id">) {
  const date = ymdToUtcDate(day);

  invariant(date, "The form schema accepts only real calendar days");

  return { day: date, location, ...toStoredEventTime(time) };
}
