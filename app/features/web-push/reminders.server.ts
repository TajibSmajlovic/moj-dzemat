import type { ReminderClock } from "#generated/prisma/client";

import { claimDueReminders } from "#app/features/important-dates/reminder-contract.server";
import { claimDuePostReminders } from "#app/features/posts/post-reminder-contract.server";
import { dispatchNow, kickWebPushDispatcher } from "#app/features/web-push/dispatcher.server";
import { queueNotification } from "#app/features/web-push/notification.server";
import {
  recordReminderWake,
  syncReminderClock,
} from "#app/features/web-push/reminder-clock.server";
import { HOUR_MS, SECOND_MS } from "#app/lib/time";
import { logger } from "#app/server/logger.server";

const CLAIM_BUDGET_MS = 2 * SECOND_MS;
const RESUME_INTERVAL_MS = 30 * SECOND_MS;

let lastResumeAt = 0;

/** Visitor traffic catches up on due reminders and retries, at most twice a minute. */
export function resumeNotifications(): void {
  if (Date.now() - lastResumeAt < RESUME_INTERVAL_MS) {
    return;
  }

  lastResumeAt = Date.now();
  void processReminders(new Date())
    .catch(() => logger.error("reminder check failed"))
    .finally(() => kickWebPushDispatcher());
}

/** The scheduled clock's entry point: queue due reminders, then send before answering. */
export async function wakeReminders(): Promise<void> {
  const now = new Date();
  const count = await processReminders(now);

  await dispatchNow();
  await recordReminderWake(now);
  logger.info({ count }, "reminder window checked");
}

export async function processReminders(now: Date): Promise<number> {
  const clock = await syncReminderClock(now);

  if (!clock) {
    return 0;
  }

  const started = Date.now();
  let queued = 0;

  do {
    const { claimed, hasMore } = await claimReminders(now, clock);

    for (const { due, outcome } of claimed) {
      if (outcome === "queued") queued++;
      logger.info(
        { result: outcome, delayMs: now.getTime() - due.getTime() },
        "reminder processed",
      );
    }

    if (!hasMore) return queued;
  } while (Date.now() - started < CLAIM_BUDGET_MS);

  setTimeout(continueReminders, SECOND_MS).unref();

  return queued;
}

/** Important dates and events announced by posts share the same send times and rules. */
async function claimReminders(now: Date, clock: ReminderClock) {
  const isExpired = (due: Date) =>
    now.getTime() - due.getTime() >= HOUR_MS || (clock.resumedAt !== null && due < clock.resumedAt);
  const dates = await claimDueReminders(now, (tx, reminder) =>
    queueNotification(
      tx,
      { source: "importantDate", ...reminder, expired: isExpired(reminder.due) },
      now,
    ),
  );
  const events = await claimDuePostReminders(now, (tx, reminder) =>
    queueNotification(
      tx,
      { source: "postEvent", ...reminder, expired: isExpired(reminder.due) },
      now,
    ),
  );

  return {
    claimed: [...dates.claimed, ...events.claimed],
    hasMore: dates.hasMore || events.hasMore,
  };
}

function continueReminders() {
  void processReminders(new Date())
    .then(() => dispatchNow())
    .catch(() => logger.error("reminder catch-up failed"));
}
