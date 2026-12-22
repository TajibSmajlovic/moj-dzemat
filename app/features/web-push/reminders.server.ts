import { claimDueReminders } from "#app/features/important-dates/reminder-contract.server";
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
    const { claimed, hasMore } = await claimDueReminders(now, (tx, reminder) => {
      const expired =
        now.getTime() - reminder.due.getTime() >= HOUR_MS ||
        (clock.resumedAt !== null && reminder.due < clock.resumedAt);

      return queueNotification(tx, { category: "dates", ...reminder, expired }, now);
    });

    for (const { due, outcome } of claimed) {
      if (outcome === "queued") queued++;
      logger.info(
        { result: outcome, delayMs: now.getTime() - due.getTime() },
        "date reminder processed",
      );
    }

    if (!hasMore) return queued;
  } while (Date.now() - started < CLAIM_BUDGET_MS);

  setTimeout(continueReminders, SECOND_MS).unref();

  return queued;
}

function continueReminders() {
  void processReminders(new Date())
    .then(() => dispatchNow())
    .catch(() => logger.error("reminder catch-up failed"));
}
