import { prisma } from "../../app/server/db.server";
import {
  ensureAdmin,
  ensureImportantDates,
  ensurePosts,
  ensureQA,
  resetGuides,
  resetPrayerTimes,
  resetProjects,
  seedAnnouncements,
} from "../../tests/e2e/fixtures";

async function seedAgentRuntime(): Promise<void> {
  try {
    await ensureAdmin();
    await ensurePosts();
    // Removes every seeded contact, also the one a project uses, so it goes first.
    await resetGuides();
    await resetProjects();
    await resetPrayerTimes();
    await ensureQA();
    await ensureImportantDates();
    await seedAnnouncements();
  } finally {
    await prisma.$disconnect();
  }
}

seedAgentRuntime().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
