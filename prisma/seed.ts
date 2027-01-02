import { syncReminderClock } from "../app/features/web-push/reminder-clock.server";
import { prisma } from "../app/server/db.server";
import { bootstrapAdmins } from "./bootstrap";

async function main() {
  await syncReminderClock(new Date());
  const initialized = await bootstrapAdmins(process.env.ADMIN_SEED_EMAILS);

  if (initialized) console.log("[seed] Initialized staff access", initialized);
}

main()
  .catch((error: unknown) => {
    console.error(
      "[seed] Failed to initialize application. Check migrations and ADMIN_SEED_EMAILS.",
      error instanceof Error ? error.name : "Unknown error",
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
