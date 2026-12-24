CREATE TABLE "PostSignups" (
    "postId" TEXT NOT NULL PRIMARY KEY,
    "lastDay" DATETIME NOT NULL,
    "capacity" INTEGER,
    "namesPublic" BOOLEAN NOT NULL DEFAULT false,
    "closedAt" DATETIME,
    "finalPeople" INTEGER,
    CONSTRAINT "PostSignups_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "EventSignup" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "token" TEXT,
    "name" TEXT NOT NULL,
    "people" INTEGER NOT NULL,
    "nameDisplay" TEXT NOT NULL DEFAULT 'hidden',
    "nameApprovedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "postId" TEXT NOT NULL,
    CONSTRAINT "EventSignup_postId_fkey" FOREIGN KEY ("postId") REFERENCES "PostSignups" ("postId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EventSignup_token_key" ON "EventSignup"("token");
CREATE INDEX "EventSignup_postId_idx" ON "EventSignup"("postId");
