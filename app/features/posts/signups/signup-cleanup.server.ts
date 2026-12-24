import { deleteOldSignups } from "#app/features/posts/signups/signups.server";
import { HOUR_MS } from "#app/lib/time";
import { logger } from "#app/server/logger.server";

let lastCleanupAt = 0;

/**
   Keeps the promise that names are deleted seven days after the event. Visits
   and the reminder clock both call it, so it needs neither of them alone.
 */
export function cleanUpSignups(): void {
  if (Date.now() - lastCleanupAt < HOUR_MS) return;

  lastCleanupAt = Date.now();
  void deleteOldSignups(new Date())
    .then((count) => {
      if (count > 0) logger.info({ count }, "old event sign-ups deleted");
    })
    .catch(() => logger.error("deleting old event sign-ups failed"));
}
