-- Prisma generates a rebuild of "Post" for the new column. Adding the column
-- directly gives the same schema without copying and dropping every post.
-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "body" TEXT NOT NULL DEFAULT '',
    "visibility" TEXT NOT NULL DEFAULT 'draft',
    "status" TEXT NOT NULL DEFAULT 'preparing',
    "fundraising" TEXT NOT NULL DEFAULT 'none',
    "showOnHome" BOOLEAN NOT NULL DEFAULT false,
    "startsOn" DATETIME,
    "plannedEndOn" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ProjectPhase" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'planned',
    "endsOn" DATETIME,
    "position" INTEGER NOT NULL,
    "projectId" TEXT NOT NULL,
    CONSTRAINT "ProjectPhase_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProjectFundingEntry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "raised" INTEGER,
    "asOf" DATETIME,
    "goal" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "editorId" TEXT,
    "projectId" TEXT NOT NULL,
    CONSTRAINT "ProjectFundingEntry_editorId_fkey" FOREIGN KEY ("editorId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ProjectFundingEntry_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProjectContributions" (
    "accountSource" TEXT NOT NULL DEFAULT 'dedicated',
    "domesticEnabled" BOOLEAN NOT NULL DEFAULT false,
    "domesticRecipient" TEXT,
    "domesticAccount" TEXT,
    "domesticBank" TEXT,
    "domesticPurpose" TEXT,
    "foreignEnabled" BOOLEAN NOT NULL DEFAULT false,
    "foreignRecipient" TEXT,
    "foreignRecipientAddress" TEXT,
    "foreignIban" TEXT,
    "foreignSwift" TEXT,
    "foreignBank" TEXT,
    "foreignBankAddress" TEXT,
    "foreignPurpose" TEXT,
    "personalEnabled" BOOLEAN NOT NULL DEFAULT false,
    "personalContact" TEXT,
    "personalPhone" TEXT,
    "personalInstructions" TEXT,
    "updatedAt" DATETIME NOT NULL,
    "projectId" TEXT NOT NULL PRIMARY KEY,
    CONSTRAINT "ProjectContributions_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProjectImage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contentType" TEXT NOT NULL,
    "altText" TEXT,
    "data" BLOB NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "position" INTEGER NOT NULL,
    "projectId" TEXT NOT NULL,
    CONSTRAINT "ProjectImage_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

ALTER TABLE "Post" ADD COLUMN "projectId" TEXT REFERENCES "Project" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Post_projectId_status_publishedAt_idx" ON "Post"("projectId", "status", "publishedAt");


-- CreateIndex
CREATE UNIQUE INDEX "Project_slug_key" ON "Project"("slug");

-- CreateIndex
CREATE INDEX "Project_visibility_status_idx" ON "Project"("visibility", "status");

-- CreateIndex
CREATE INDEX "ProjectPhase_projectId_position_idx" ON "ProjectPhase"("projectId", "position");

-- CreateIndex
CREATE INDEX "ProjectFundingEntry_projectId_id_idx" ON "ProjectFundingEntry"("projectId", "id");

-- CreateIndex
CREATE INDEX "ProjectFundingEntry_editorId_idx" ON "ProjectFundingEntry"("editorId");

-- CreateIndex
CREATE INDEX "ProjectImage_projectId_position_idx" ON "ProjectImage"("projectId", "position");

