-- A subscriber to posts keeps receiving all of them, now as two choices.
ALTER TABLE "PushSubscription" ADD COLUMN "obituaries" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PushSubscription" ADD COLUMN "news" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PushSubscription" ADD COLUMN "reminders" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PushSubscription" ADD COLUMN "announcements" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "ImportantDate" ADD COLUMN "reminder" TEXT NOT NULL DEFAULT 'none';
ALTER TABLE "ImportantDate" ADD COLUMN "reminderMessage" TEXT;
ALTER TABLE "ImportantDate" ADD COLUMN "nextReminderAt" DATETIME;
CREATE INDEX "ImportantDate_nextReminderAt_idx" ON "ImportantDate"("nextReminderAt");

ALTER TABLE "PostEvent" ADD COLUMN "reminder" TEXT NOT NULL DEFAULT 'none';
ALTER TABLE "PostEvent" ADD COLUMN "nextReminderAt" DATETIME;
CREATE INDEX "PostEvent_nextReminderAt_idx" ON "PostEvent"("nextReminderAt");

CREATE TABLE "ReminderClock" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "pausedAt" DATETIME,
    "resumedAt" DATETIME,
    "lastWakeAt" DATETIME
);

-- The rename keeps deliveries pointing at the table. Every decision keeps its ID and result.
ALTER TABLE "PostNotification" RENAME TO "PushNotification";
PRAGMA foreign_keys=OFF;
BEGIN TRANSACTION;
CREATE TABLE "new_PushNotification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "decisionKey" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "source" TEXT NOT NULL,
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
INSERT INTO "new_PushNotification" ("id", "decisionKey", "category", "source", "sourceId", "status", "skipReason", "titleSnapshot", "resolverPathSnapshot", "deadlineAt", "completedAt", "cancelledAt", "expiredAt", "createdAt", "updatedAt")
SELECT
    "id",
    'posts:' || "postId",
    CASE
        WHEN "postId" IN (SELECT "id" FROM "Post" WHERE "type" = 'smrtovnica') THEN 'obituaries'
        ELSE 'news'
    END,
    'post',
    "postId", "status", "skipReason", "titleSnapshot", "resolverPathSnapshot", "deadlineAt", "completedAt", "cancelledAt", "expiredAt", "createdAt", "updatedAt"
FROM "PushNotification";
DROP TABLE "PushNotification";
ALTER TABLE "new_PushNotification" RENAME TO "PushNotification";
CREATE UNIQUE INDEX "PushNotification_decisionKey_key" ON "PushNotification"("decisionKey");
CREATE INDEX "PushNotification_status_deadlineAt_idx" ON "PushNotification"("status", "deadlineAt");
CREATE INDEX "PushNotification_source_sourceId_idx" ON "PushNotification"("source", "sourceId");
COMMIT;
PRAGMA foreign_keys=ON;
