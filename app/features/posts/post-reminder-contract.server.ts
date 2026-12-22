import type { Prisma } from "#generated/prisma/client";

import { eventLine, toPostEvent } from "#app/features/posts/post-event";
import { postEventSelect } from "#app/features/posts/post-events.server";
import { postNotificationResolverHref } from "#app/features/posts/post-routes";
import type { ClaimedReminders, DueReminder } from "#app/lib/reminder";
import { prisma } from "#app/server/db.server";

const CLAIM_BATCH_SIZE = 100;

export type DuePostReminder = DueReminder & { path: string };

/**
 * Claims a batch of post-event reminders due at `now`, oldest first. Clearing
 * the schedule and running `handle` share a transaction, so a repeated or
 * concurrent run claims a reminder at most once.
 */
export async function claimDuePostReminders<T>(
  now: Date,
  handle: (tx: Prisma.TransactionClient, reminder: DuePostReminder) => Promise<T>,
): Promise<ClaimedReminders<T>> {
  const rows = await prisma.postEvent.findMany({
    where: { nextReminderAt: { lte: now } },
    select: {
      ...postEventSelect,
      reminder: true,
      nextReminderAt: true,
      updatedAt: true,
      post: { select: { id: true, title: true, status: true, publishedAt: true } },
    },
    orderBy: { nextReminderAt: "asc" },
    take: CLAIM_BATCH_SIZE,
  });
  const claimed: ClaimedReminders<T>["claimed"] = [];

  for (const { post, reminder, nextReminderAt: due, updatedAt, ...row } of rows) {
    if (!due) {
      continue;
    }

    const event = toPostEvent(row);
    // Without the date, "tomorrow" would mislead someone who reads it a day later.
    const message = `${reminder === "previous" ? "Sutra" : "Danas"}: ${eventLine(event)}`;
    // Whoever hears about the event only after this slot is not reminded of it as well.
    const announced = post.status === "published" && post.publishedAt <= due;

    const outcome = await prisma.$transaction(async (tx) => {
      const { count } = await tx.postEvent.updateMany({
        where: { id: row.id, nextReminderAt: due, updatedAt },
        data: { nextReminderAt: null },
      });

      if (count === 0) return "existing" as const;
      if (!announced) return "skipped" as const;

      return handle(tx, {
        id: row.id,
        title: post.title,
        day: event.day,
        message,
        path: postNotificationResolverHref(post.id),
        due,
      });
    });

    claimed.push({ due, outcome });
  }

  return { claimed, hasMore: rows.length === CLAIM_BATCH_SIZE };
}
