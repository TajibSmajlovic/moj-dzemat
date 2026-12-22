-- CreateTable
CREATE TABLE "PostEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "day" DATETIME NOT NULL,
    "startMinute" INTEGER,
    "endMinute" INTEGER,
    "afterPrayer" TEXT,
    "location" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "postId" TEXT NOT NULL,
    CONSTRAINT "PostEvent_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PostEvent_day_idx" ON "PostEvent"("day");

-- CreateIndex
CREATE INDEX "PostEvent_postId_day_idx" ON "PostEvent"("postId", "day");
