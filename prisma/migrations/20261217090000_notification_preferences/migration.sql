ALTER TABLE "PushSubscription" ADD COLUMN "posts" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PushSubscription" ADD COLUMN "dates" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PushSubscription" ADD COLUMN "announcements" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ImportantDate" ADD COLUMN "reminder" TEXT NOT NULL DEFAULT 'none';
ALTER TABLE "ImportantDate" ADD COLUMN "reminderMessage" TEXT;
ALTER TABLE "ImportantDate" ADD COLUMN "nextReminderAt" DATETIME;
CREATE INDEX "ImportantDate_nextReminderAt_idx" ON "ImportantDate"("nextReminderAt");
CREATE TABLE "ReminderClock" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT, "pausedAt" DATETIME, "resumedAt" DATETIME, "lastWakeAt" DATETIME);

-- Preserve delivery foreign keys, IDs and terminal decisions, including legacy skips.
ALTER TABLE "PostNotification" RENAME TO "PushNotification";
PRAGMA foreign_keys=OFF;
BEGIN TRANSACTION;
CREATE TABLE "new_PushNotification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "decisionKey" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "eventDay" TEXT,
    "body" TEXT,
    "status" TEXT NOT NULL,
    "skipReason" TEXT,
    "titleSnapshot" TEXT NOT NULL,
    "resolverPathSnapshot" TEXT NOT NULL,
    "deadlineAt" DATETIME NOT NULL,
    "completedAt" DATETIME,
    "cancelledAt" DATETIME,
    "expiredAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_PushNotification" ("body", "cancelledAt", "category", "completedAt", "createdAt", "deadlineAt", "decisionKey", "eventDay", "expiredAt", "id", "resolverPathSnapshot", "skipReason", "sourceId", "status", "titleSnapshot", "updatedAt") SELECT NULL, "cancelledAt", 'posts', "completedAt", "createdAt", "deadlineAt", 'posts:' || "postId", NULL, "expiredAt", "id", "resolverPathSnapshot", "skipReason", "postId", "status", "titleSnapshot", "updatedAt" FROM "PushNotification";
DROP TABLE "PushNotification";
ALTER TABLE "new_PushNotification" RENAME TO "PushNotification";
CREATE UNIQUE INDEX "PushNotification_decisionKey_key" ON "PushNotification"("decisionKey");
CREATE INDEX "PushNotification_status_deadlineAt_idx" ON "PushNotification"("status", "deadlineAt");
CREATE INDEX "PushNotification_category_sourceId_idx" ON "PushNotification"("category", "sourceId");
COMMIT;
PRAGMA foreign_keys=ON;
