-- CreateTable
CREATE TABLE "Contact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "role" TEXT NOT NULL,
    "name" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "note" TEXT,
    "onContactPage" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "_ContactToGuide" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_ContactToGuide_A_fkey" FOREIGN KEY ("A") REFERENCES "Contact" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_ContactToGuide_B_fkey" FOREIGN KEY ("B") REFERENCES "Guide" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Every person and number of the contact page becomes a contact, before the old columns go.
INSERT INTO "Contact" ("id", "role", "phone", "onContactPage", "position", "createdAt", "updatedAt")
SELECT 'dzemat', 'Telefon džemata', "contactPhone", "showContact", 0, "createdAt", "updatedAt"
FROM "CommunityInfo" WHERE "contactPhone" IS NOT NULL;

INSERT INTO "Contact" ("id", "role", "name", "phone", "email", "onContactPage", "position", "createdAt", "updatedAt")
SELECT 'imam', 'Imam', "imamName", "imamPhone", "imamEmail", "showImam", 1, "createdAt", "updatedAt"
FROM "CommunityInfo" WHERE COALESCE("imamName", "imamPhone", "imamEmail") IS NOT NULL;

INSERT INTO "Contact" ("id", "role", "note", "onContactPage", "position", "createdAt", "updatedAt")
SELECT 'odbor', 'Odbor džemata', "boardNote", "showBoard", 2, "createdAt", "updatedAt"
FROM "CommunityInfo" WHERE "boardNote" IS NOT NULL;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CommunityInfo" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "showAbout" BOOLEAN NOT NULL DEFAULT true,
    "showContact" BOOLEAN NOT NULL DEFAULT true,
    "showBank" BOOLEAN NOT NULL DEFAULT true,
    "showLocation" BOOLEAN NOT NULL DEFAULT true,
    "aboutText" TEXT,
    "contactEmail" TEXT,
    "officeHours" TEXT,
    "bankAccount" TEXT,
    "bankBeneficiary" TEXT,
    "bankName" TEXT,
    "bankSwift" TEXT,
    "bankNote" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_CommunityInfo" ("aboutText", "bankAccount", "bankBeneficiary", "bankName", "bankNote", "bankSwift", "contactEmail", "createdAt", "id", "officeHours", "showAbout", "showBank", "showContact", "showLocation", "updatedAt") SELECT "aboutText", "bankAccount", "bankBeneficiary", "bankName", "bankNote", "bankSwift", "contactEmail", "createdAt", "id", "officeHours", "showAbout", "showBank", "showContact", "showLocation", "updatedAt" FROM "CommunityInfo";
DROP TABLE "CommunityInfo";
ALTER TABLE "new_CommunityInfo" RENAME TO "CommunityInfo";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "_ContactToGuide_AB_unique" ON "_ContactToGuide"("A", "B");

-- CreateIndex
CREATE INDEX "_ContactToGuide_B_index" ON "_ContactToGuide"("B");

