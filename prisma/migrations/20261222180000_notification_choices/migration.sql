ALTER TABLE "PostEvent" ADD COLUMN "reminder" TEXT NOT NULL DEFAULT 'none';
ALTER TABLE "PostEvent" ADD COLUMN "nextReminderAt" DATETIME;
CREATE INDEX "PostEvent_nextReminderAt_idx" ON "PostEvent"("nextReminderAt");

-- A subscriber to all posts keeps receiving all of them, now as two choices.
ALTER TABLE "PushSubscription" RENAME COLUMN "posts" TO "news";
ALTER TABLE "PushSubscription" RENAME COLUMN "dates" TO "reminders";
ALTER TABLE "PushSubscription" ADD COLUMN "obituaries" BOOLEAN NOT NULL DEFAULT true;
UPDATE "PushSubscription" SET "obituaries" = "news";

-- Rebuilt to add the required "source". Deliveries keep pointing at the same IDs.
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
INSERT INTO "new_PushNotification" ("id", "decisionKey", "category", "source", "sourceId", "eventDay", "body", "status", "skipReason", "titleSnapshot", "resolverPathSnapshot", "deadlineAt", "completedAt", "cancelledAt", "expiredAt", "createdAt", "updatedAt")
SELECT
    "id",
    "decisionKey",
    CASE
        WHEN "category" = 'dates' THEN 'reminders'
        WHEN "category" = 'announcements' THEN 'announcements'
        WHEN "sourceId" IN (SELECT "id" FROM "Post" WHERE "type" = 'smrtovnica') THEN 'obituaries'
        ELSE 'news'
    END,
    CASE "category"
        WHEN 'dates' THEN 'importantDate'
        WHEN 'announcements' THEN 'announcement'
        ELSE 'post'
    END,
    "sourceId", "eventDay", "body", "status", "skipReason", "titleSnapshot", "resolverPathSnapshot", "deadlineAt", "completedAt", "cancelledAt", "expiredAt", "createdAt", "updatedAt"
FROM "PushNotification";
DROP TABLE "PushNotification";
ALTER TABLE "new_PushNotification" RENAME TO "PushNotification";
CREATE UNIQUE INDEX "PushNotification_decisionKey_key" ON "PushNotification"("decisionKey");
CREATE INDEX "PushNotification_status_deadlineAt_idx" ON "PushNotification"("status", "deadlineAt");
CREATE INDEX "PushNotification_source_sourceId_idx" ON "PushNotification"("source", "sourceId");
COMMIT;
PRAGMA foreign_keys=ON;
