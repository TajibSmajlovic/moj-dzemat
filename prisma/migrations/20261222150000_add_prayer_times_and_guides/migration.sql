-- CreateTable
CREATE TABLE "PrayerTimes" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "sabahMinute" INTEGER,
    "dzumaWinterMinute" INTEGER,
    "dzumaSummerMinute" INTEGER,
    "teravijaMinute" INTEGER,
    "teravijaFrom" DATETIME,
    "teravijaUntil" DATETIME,
    "bajramMinute" INTEGER,
    "bajramOn" DATETIME,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Guide" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "body" TEXT NOT NULL DEFAULT '',
    "visibility" TEXT NOT NULL DEFAULT 'draft',
    "reviewedOn" DATETIME,
    "position" INTEGER NOT NULL,
    "topic" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Guide_slug_key" ON "Guide"("slug");

-- CreateIndex
CREATE INDEX "Guide_visibility_position_idx" ON "Guide"("visibility", "position");

