import type { ReminderClock } from "#generated/prisma/client";

import { cancelNotifications } from "#app/features/web-push/notification.server";
import { prisma } from "#app/server/db.server";
import { env } from "#app/server/env.server";

const CLOCK_ID = 1;

export function remindersEnabled(): boolean {
  const config = env();

  return config.WEB_PUSH_ENABLED && Boolean(config.REMINDER_WAKE_SECRET);
}

/**
 * Records when scheduled reminders were paused or resumed, and returns the
 * running clock or `null` while paused. Deployment runs it too, so a pause is
 * recorded even when no visitor arrives.
 */
export async function syncReminderClock(now: Date): Promise<ReminderClock | null> {
  const clock = await prisma.reminderClock.findUnique({ where: { id: CLOCK_ID } });

  if (remindersEnabled()) {
    if (clock && !clock.pausedAt) {
      return clock;
    }

    return prisma.reminderClock.upsert({
      where: { id: CLOCK_ID },
      create: { id: CLOCK_ID },
      update: { pausedAt: null, resumedAt: now },
    });
  }

  if (!clock?.pausedAt) {
    await prisma.$transaction(async (tx) => {
      await tx.reminderClock.upsert({
        where: { id: CLOCK_ID },
        create: { id: CLOCK_ID, pausedAt: now },
        update: { pausedAt: now },
      });
      await cancelNotifications(tx, { category: "reminders" }, now);
    });
  }

  return null;
}

export async function recordReminderWake(now: Date): Promise<void> {
  await prisma.reminderClock.update({ where: { id: CLOCK_ID }, data: { lastWakeAt: now } });
}
