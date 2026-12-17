import { claimDueReminders } from "#app/features/important-dates/reminder-contract.server";
import { dispatchNow, kickWebPushDispatcher } from "#app/features/web-push/dispatcher.server";
import { queueNotification } from "#app/features/web-push/notification.server";
import {
  recordReminderWake,
  syncReminderClock,
} from "#app/features/web-push/reminder-clock.server";
import { HOUR_MS, SECOND_MS } from "#app/lib/time";
import { logger } from "#app/server/logger.server";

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

  const { resumedAt } = clock;
  const claimed = await claimDueReminders(now, (tx, reminder) => {
    const missed =
      now.getTime() - reminder.due.getTime() >= HOUR_MS ||
      (resumedAt !== null && reminder.due < resumedAt);

    return missed
      ? Promise.resolve("expired" as const)
      : queueNotification(tx, { category: "dates", ...reminder }, now);
  });

  for (const { due, outcome } of claimed) {
    logger.info(
      { result: outcome, delayMs: now.getTime() - due.getTime() },
      "date reminder processed",
    );
  }

  return claimed.filter(({ outcome }) => outcome === "queued").length;
}
