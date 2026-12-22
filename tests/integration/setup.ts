import { config } from "dotenv";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { afterAll, afterEach, inject } from "vitest";

import { truncateAllTables } from "./truncate";

// Load environment variables from .env file before any other code runs.
// This ensures secrets and configuration are available for all modules.
config({ path: path.resolve(import.meta.dirname, "../../.env") });

/**
 * Per-file integration setup. Vitest evaluates this file for every test file, so
 * each one:
 *
 *   1. gets its own copy of the migrated template from `global-setup.ts`,
 *   2. deletes rows from every table between tests so each case starts clean,
 *   3. clears the in-process caches that outlive those rows.
 *
 * We avoid a per-test `prisma.$transaction` rollback because Prisma's
 * interactive transactions clash with queries outside the callback
 * (our server utilities talk to the shared singleton).
 */

const template = inject("databaseTemplate");
const database = path.join(path.dirname(template), `${randomUUID()}.db`);

fs.copyFileSync(template, database);
process.env.DATABASE_URL = `file:${database}`;

afterEach(async () => {
  const [{ invalidateActiveAnnouncement }, { invalidateCommunityInfo }] = await Promise.all([
    import("#app/features/announcements/site-announcement.server"),
    import("#app/features/contact/contact.server"),
  ]);

  await truncateAllTables();

  // Both singletons are memoised in module scope with a TTL, and only the
  // server's own write paths invalidate them. Empty tables are not enough:
  // a public or auth loader leaves a cache that would serve a row the next
  // test already deleted.
  invalidateActiveAnnouncement();
  invalidateCommunityInfo();
});

afterAll(async () => {
  const { prisma } = await import("#app/server/db.server");

  await prisma.$disconnect();
  fs.rmSync(database);
});
