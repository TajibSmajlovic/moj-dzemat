-- Prisma generates a rebuild of the table. Changing the columns directly gives
-- the same schema without copying saved payment details.
ALTER TABLE "ProjectContributions" ADD COLUMN "personalContactId" TEXT REFERENCES "Contact" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- A typed person who is not a contact yet becomes one, away from the contact page.
-- The same number under another name is another contact, because visitors saw that name.
INSERT INTO "Contact" ("id", "role", "name", "phone", "onContactPage", "position", "createdAt", "updatedAt")
SELECT
    'donacije-' || MIN("Project"."id"),
    'Kontakt za donacije',
    "personalContact",
    "personalPhone",
    false,
    (SELECT COALESCE(MAX("position"), -1) + 1 FROM "Contact"),
    MIN("Project"."createdAt"),
    MIN("Project"."createdAt")
FROM "ProjectContributions"
JOIN "Project" ON "Project"."id" = "ProjectContributions"."projectId"
WHERE COALESCE("personalContact", "personalPhone") IS NOT NULL
    AND NOT EXISTS (
        SELECT 1 FROM "Contact" AS "listed"
        WHERE "listed"."name" IS "personalContact" AND "listed"."phone" IS "personalPhone"
    )
GROUP BY "personalContact", "personalPhone";

-- Only contacts with a number can be chosen.
UPDATE "ProjectContributions" SET "personalContactId" = (
    SELECT "id" FROM "Contact"
    WHERE "name" IS "personalContact" AND "phone" = "personalPhone"
    ORDER BY "position", "createdAt"
    LIMIT 1
);

ALTER TABLE "ProjectContributions" DROP COLUMN "personalContact";
ALTER TABLE "ProjectContributions" DROP COLUMN "personalPhone";

-- CreateIndex
CREATE INDEX "ProjectContributions_personalContactId_idx" ON "ProjectContributions"("personalContactId");
