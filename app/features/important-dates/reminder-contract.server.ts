import type { Prisma } from "#generated/prisma/client";

import { nextReminder, reminderDay } from "#app/features/important-dates/reminder";
import { dateToYmd, formatYmdLong } from "#app/lib/date";
import { HOUR_MS } from "#app/lib/time";
import { prisma } from "#app/server/db.server";

const CLAIM_BATCH_SIZE = 100;

/** One scheduled reminder occurrence, ready to be turned into a notification. */
export type DueReminder = {
  id: string;
  title: string;
  /** The event's calendar day (YYYY-MM-DD), not the day the reminder is sent. */
  day: string;
  yearly: boolean;
  message: string;
  due: Date;
};

type ClaimedReminder<T> = { due: Date; outcome: T | "existing" };

/**
 * Claims a batch of reminders due at `now`, oldest first. Each claim advances the
 * row's schedule and runs `handle` in the same transaction, so a repeated or
 * concurrent run claims an occurrence at most once.
 */
export async function claimDueReminders<T>(
  now: Date,
  handle: (tx: Prisma.TransactionClient, reminder: DueReminder) => Promise<T>,
) {
  const rows = await prisma.importantDate.findMany({
    where: { nextReminderAt: { lte: now }, reminder: { not: "none" } },
    orderBy: { nextReminderAt: "asc" },
    take: CLAIM_BATCH_SIZE,
  });
  const claimed: ClaimedReminder<T>[] = [];
  let hasMore = rows.length === CLAIM_BATCH_SIZE;

  for (const row of rows) {
    const due = row.nextReminderAt;

    if (!due) {
      continue;
    }

    const day = reminderDay(due, row.reminder);
    // After a long pause the current year's slot may still be open.
    const after = new Date(Math.max(due.getTime(), now.getTime() - HOUR_MS));
    const nextReminderAt = row.recursYearly
      ? nextReminder(dateToYmd(row.date), true, row.reminder, after)
      : null;

    if (nextReminderAt && nextReminderAt <= now) hasMore = true;

    const reminder: DueReminder = {
      id: row.id,
      title: row.title,
      day,
      yearly: row.recursYearly,
      message: row.reminderMessage ?? formatYmdLong(day),
      due,
    };

    const outcome = await prisma.$transaction(async (tx) => {
      const { count } = await tx.importantDate.updateMany({
        where: { id: row.id, nextReminderAt: due, updatedAt: row.updatedAt },
        data: { nextReminderAt },
      });

      return count === 0 ? ("existing" as const) : handle(tx, reminder);
    });

    claimed.push({ due, outcome });
  }

  return { claimed, hasMore };
}
