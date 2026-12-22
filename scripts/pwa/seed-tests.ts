import { prisma } from "#app/server/db.server";

import { ensureAdmin } from "../../tests/e2e/fixtures/seed-admin";
import {
  PWA_TEST_ACCOUNT,
  PWA_TEST_APPEAL,
  PWA_TEST_EVENT,
  PWA_TEST_POSTS,
  PWA_TEST_PROJECT,
} from "../../tests/e2e/pwa/fixtures";

if (process.env.PWA_TEST_RUN !== "true") {
  throw new Error("Refusing to seed outside the isolated PWA test runner.");
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl?.startsWith("file:") || !databaseUrl.includes("moj-dzemat-pwa-tests-")) {
  throw new Error("The PWA test database must be an isolated temporary SQLite file.");
}

try {
  // The admin reads an obituary photo under the production policy.
  await ensureAdmin();
  await prisma.post.createMany({
    data: PWA_TEST_POSTS.map((post) => ({
      ...post,
      status: "published",
    })),
  });
  await prisma.project.create({
    data: {
      ...PWA_TEST_PROJECT,
      name: "PWA test projekat",
      summary: "Projekat za provjeru offline pohrane.",
      body: "<p>Opis projekta.</p>",
      visibility: "published",
      fundraising: "active",
      contributions: {
        create: {
          domesticEnabled: true,
          domesticRecipient: "Džemat Primjer",
          domesticAccount: PWA_TEST_ACCOUNT,
        },
      },
      posts: {
        create: {
          ...PWA_TEST_APPEAL,
          body: "<p>Pomozimo projekat.</p>",
          type: "sergija",
          status: "published",
          publishedAt: new Date("2026-07-01T12:00:00.000Z"),
        },
      },
    },
  });
  await prisma.postEvent.create({
    data: {
      postId: PWA_TEST_POSTS[PWA_TEST_EVENT.postIndex]!.id,
      day: PWA_TEST_EVENT.day,
      afterPrayer: "jacija",
      location: PWA_TEST_EVENT.location,
    },
  });
  await prisma.siteAnnouncement.create({
    data: {
      id: "pwa-test-announcement",
      message: "PWA testna obavijesna traka nije offline sadržaj.",
      isActive: true,
      createdAt: new Date("2026-07-20T13:00:00.000Z"),
    },
  });
  await prisma.question.create({
    data: {
      id: "pwa-test-question",
      question: "Da li je ovo PWA testno pitanje?",
      answer: "Jeste, ali se pitanje ne pohranjuje za offline korištenje.",
      answeredAt: new Date("2026-07-20T13:30:00.000Z"),
      createdAt: new Date("2026-07-20T13:15:00.000Z"),
    },
  });
} finally {
  await prisma.$disconnect();
}
