import { describe, expect, it, vi } from "vitest";

import { getUpcomingImportantDates } from "#app/features/important-dates/important-dates.server";
import { queueNotification } from "#app/features/web-push/notification.server";
import { processReminders } from "#app/features/web-push/reminders.server";
import { upsertPushSubscription } from "#app/features/web-push/subscription.server";
import { prisma } from "#app/server/db.server";
const config = vi.hoisted(() => ({
  WEB_PUSH_ENABLED: true,
  REMINDER_WAKE_SECRET: "test".repeat(10),
  WEB_PUSH_ENCRYPTION_KEYS: Buffer.alloc(32, 5).toString("base64url"),
}));

vi.mock("#app/server/env.server", () => ({ env: () => config }));
const resolve = () => Promise.resolve([{ address: "8.8.8.8", family: 4 as const }]);
const due = new Date("2026-12-31T17:00:00Z");
const data = {
  title: "Skupština",
  date: new Date("2027-01-01"),
  nextReminderAt: due,
  recursYearly: true,
  reminder: "previous" as const,
  reminderMessage: "Sutra u 10 sati",
};

async function subscriber() {
  return prisma.pushSubscription.create({
    data: {
      endpointHash: "date-device",
      encryptedSubscription: "fixture",
      obituaries: false,
      news: false,
      reminders: true,
    },
  });
}

describe("notification audience", () => {
  it("claims an annual reminder once at the year boundary and leaves future delivery intact", async () => {
    const row = await prisma.importantDate.create({ data });
    const device = await subscriber();

    await prisma.pushSubscription.create({
      data: { endpointHash: "legacy", encryptedSubscription: "fixture" },
    });
    expect(
      await getUpcomingImportantDates({ fromYmd: "2026-12-31", untilYmd: "2027-12-31" }),
    ).toEqual([
      { id: row.id, title: "Skupština", date: new Date("2027-01-01"), description: null },
    ]);
    expect(await processReminders(new Date("2026-12-31T16:59:59Z"))).toBe(0);
    expect(await processReminders(due)).toBe(1);
    expect(await processReminders(due)).toBe(0);
    expect(await prisma.pushDelivery.findMany({ select: { subscriptionId: true } })).toEqual([
      { subscriptionId: device.id },
    ]);
    expect(await prisma.pushNotification.findFirst()).toMatchObject({
      body: "Sutra u 10 sati",
      eventDay: "2027-01-01",
      deadlineAt: new Date("2026-12-31T18:00:00Z"),
    });
    expect(await prisma.importantDate.findFirst()).toMatchObject({
      nextReminderAt: new Date("2027-12-31T17:00:00Z"),
    });
    expect(await processReminders(new Date("2027-12-31T17:59:59Z"))).toBe(1);
  });
  it("reminds again after a one-off date moves to another day", async () => {
    await subscriber();
    const row = await prisma.importantDate.create({
      data: {
        ...data,
        date: new Date("2027-01-05"),
        recursYearly: false,
        reminder: "same",
        nextReminderAt: new Date("2027-01-05T08:00:00Z"),
      },
    });

    expect(await processReminders(new Date("2027-01-05T08:00:00Z"))).toBe(1);

    await prisma.importantDate.update({
      where: { id: row.id },
      data: { date: new Date("2027-01-20"), nextReminderAt: new Date("2027-01-20T08:00:00Z") },
    });

    expect(await processReminders(new Date("2027-01-20T08:00:00Z"))).toBe(1);
    expect(
      await prisma.pushNotification.findMany({
        select: { eventDay: true, status: true },
        orderBy: { eventDay: "asc" },
      }),
    ).toEqual([
      { eventDay: "2027-01-05", status: "pending" },
      { eventDay: "2027-01-20", status: "pending" },
    ]);
  });
  it("claims the current annual slot even when last year's slot is still pending", async () => {
    await subscriber();
    await prisma.importantDate.create({ data });
    const now = new Date("2027-12-31T17:05:00Z");

    expect(await processReminders(now)).toBe(1);
    expect(await processReminders(now)).toBe(0);
    expect(
      await prisma.pushNotification.findMany({
        where: { status: "pending" },
        select: { eventDay: true },
      }),
    ).toEqual([{ eventDay: "2028-01-01" }]);
    expect(await prisma.importantDate.findFirst()).toMatchObject({
      nextReminderAt: new Date("2028-12-31T17:00:00Z"),
    });
  });

  it("keeps an expired occurrence consumed when its timing changes", async () => {
    await subscriber();
    const row = await prisma.importantDate.create({ data });

    await processReminders(new Date("2026-12-31T18:00:00Z"));
    const morning = new Date("2027-01-01T08:00:00Z");

    await prisma.importantDate.update({
      where: { id: row.id },
      data: { reminder: "same", nextReminderAt: morning },
    });

    expect(await processReminders(morning)).toBe(0);
    expect(await prisma.pushNotification.findFirst()).toMatchObject({
      eventDay: "2027-01-01",
      status: "expired",
      body: null,
    });
    expect(await prisma.pushDelivery.count()).toBe(0);
  });

  it("discards a missed slot at the deadline", async () => {
    await subscriber();
    await prisma.importantDate.create({ data });
    expect(await processReminders(new Date("2026-12-31T18:00:00Z"))).toBe(0);
    expect(await prisma.pushDelivery.count()).toBe(0);
    expect(await prisma.importantDate.findFirst()).toMatchObject({
      nextReminderAt: new Date("2027-12-31T17:00:00Z"),
    });
  });
  it("skips paused slots even when resumed within an hour", async () => {
    await subscriber();
    await prisma.importantDate.create({ data });
    config.WEB_PUSH_ENABLED = false;

    try {
      await processReminders(due);
    } finally {
      config.WEB_PUSH_ENABLED = true;
    }

    expect(await processReminders(new Date("2026-12-31T17:10:00Z"))).toBe(0);
    expect(await prisma.pushDelivery.count()).toBe(0);
  });
  it("preserves preferences on refresh and only cancels opted-out work", async () => {
    const sub = {
      endpoint: "https://push.example.com/a",
      auth: "fixture",
      p256dh: "fixture",
      expirationTime: null,
    };

    const choices = { obituaries: false, news: false, reminders: true, announcements: true };

    await upsertPushSubscription(sub, choices, resolve);
    expect(await upsertPushSubscription(sub, "legacy", resolve)).toEqual(choices);
    await prisma.importantDate.create({ data });
    await processReminders(due);
    const send = () =>
      prisma.$transaction((tx) =>
        queueNotification(
          tx,
          { source: "announcement", id: "test", message: "Džuma u 13 sati", path: "/" },
          due,
        ),
      );

    expect(await send()).toBe("queued");
    expect(await send()).toBe("existing");
    await upsertPushSubscription(sub, { ...choices, reminders: false }, resolve);
    expect(
      await prisma.pushDelivery.count({
        where: { status: "cancelled", notification: { category: "reminders" } },
      }),
    ).toBe(1);
    expect(
      await prisma.pushDelivery.count({
        where: { status: "pending", notification: { category: "announcements" } },
      }),
    ).toBe(1);
    await expect(
      upsertPushSubscription({ ...sub, auth: "wrong" }, "sync", resolve),
    ).rejects.toMatchObject({ status: 403 });
  });
});

it("delivers each category to exactly the devices that chose it, in every combination", async () => {
  const devices = Array.from({ length: 15 }, (_, index) => ({
    endpointHash: String(index + 1).padStart(2, "0"),
    encryptedSubscription: "test",
    obituaries: Boolean((index + 1) & 1),
    news: Boolean((index + 1) & 2),
    reminders: Boolean((index + 1) & 4),
    announcements: Boolean((index + 1) & 8),
  }));
  const post = { title: "Post", body: "", path: "/objave/otvori/1", skipReason: null };

  await prisma.pushSubscription.createMany({ data: devices });
  await prisma.importantDate.create({ data });
  await processReminders(due);
  await prisma.$transaction(async (tx) => {
    await queueNotification(tx, { source: "post", id: "1", category: "obituaries", ...post }, due);
    await queueNotification(tx, { source: "post", id: "2", category: "news", ...post }, due);
    await queueNotification(
      tx,
      { source: "announcement", id: "1", message: "Promjena", path: "/" },
      due,
    );
  });

  for (const category of ["obituaries", "news", "reminders", "announcements"] as const) {
    const rows = await prisma.pushDelivery.findMany({
      where: { notification: { category } },
      select: { endpointHashSnapshot: true },
      orderBy: { endpointHashSnapshot: "asc" },
    });

    expect(rows.map((r) => r.endpointHashSnapshot)).toEqual(
      devices.filter((d) => d[category]).map((d) => d.endpointHash),
    );
  }
});

describe("post event reminders", () => {
  const evening = new Date("2027-01-04T17:00:00Z");
  const morning = new Date("2027-01-05T08:00:00Z");

  async function announcedEvent({
    status = "published",
    publishedAt = new Date("2027-01-02T10:00:00Z"),
  }: { status?: "draft" | "published"; publishedAt?: Date } = {}) {
    return prisma.postEvent.create({
      data: {
        id: "bajram",
        day: new Date("2027-01-05"),
        startMinute: 10 * 60,
        location: "Mekteb",
        reminder: "previous",
        nextReminderAt: evening,
        post: {
          create: {
            id: "najava",
            slug: "najava",
            title: "Druženje u mektebu",
            body: "Tekst.",
            type: "obavijest",
            status,
            publishedAt,
          },
        },
      },
    });
  }

  it("reminds once, with the time and place, and opens the post", async () => {
    await subscriber();
    await announcedEvent();

    expect(await processReminders(new Date("2027-01-04T16:59:59Z"))).toBe(0);
    expect(await processReminders(evening)).toBe(1);
    expect(await processReminders(evening)).toBe(0);
    expect(await prisma.pushNotification.findMany()).toEqual([
      expect.objectContaining({
        category: "reminders",
        source: "postEvent",
        sourceId: "bajram",
        titleSnapshot: "Druženje u mektebu",
        body: "Sutra: utorak, 5. januar 2027. · u 10:00 · Mekteb",
        resolverPathSnapshot: "/objave/otvori/najava",
        deadlineAt: new Date("2027-01-04T18:00:00Z"),
      }),
    ]);
    expect(await prisma.postEvent.findFirst()).toMatchObject({
      reminder: "previous",
      nextReminderAt: null,
    });
  });

  it("stays quiet about a draft and about a post published after the send time", async () => {
    await subscriber();
    await announcedEvent({ status: "draft" });
    expect(await processReminders(evening)).toBe(0);

    await prisma.post.deleteMany();
    await announcedEvent({ publishedAt: new Date("2027-01-04T17:05:00Z") });
    expect(await processReminders(new Date("2027-01-04T17:10:00Z"))).toBe(0);
    expect(await prisma.pushNotification.count()).toBe(0);
  });

  it("discards a send time missed by an hour", async () => {
    await subscriber();
    await announcedEvent();

    expect(await processReminders(new Date("2027-01-04T18:00:00Z"))).toBe(0);
    expect(await prisma.pushNotification.findFirst()).toMatchObject({
      status: "expired",
      body: null,
    });
  });

  it("reminds again at the new time when the editor picks the morning instead", async () => {
    await subscriber();
    await announcedEvent();
    await processReminders(evening);
    await prisma.postEvent.update({
      where: { id: "bajram" },
      data: { reminder: "same", nextReminderAt: morning },
    });

    expect(await processReminders(morning)).toBe(1);
    expect(
      await prisma.pushNotification.findMany({
        select: { body: true },
        orderBy: { createdAt: "asc" },
      }),
    ).toEqual([
      { body: "Sutra: utorak, 5. januar 2027. · u 10:00 · Mekteb" },
      { body: "Danas: utorak, 5. januar 2027. · u 10:00 · Mekteb" },
    ]);
  });
});

it("cancels pending reminders on a deliberate pause", async () => {
  await subscriber();
  await prisma.importantDate.create({ data });
  await processReminders(due);
  config.WEB_PUSH_ENABLED = false;

  try {
    await processReminders(due);
  } finally {
    config.WEB_PUSH_ENABLED = true;
  }

  await processReminders(new Date("2026-12-31T17:04:00Z"));
  expect(await prisma.pushDelivery.findFirst()).toMatchObject({ status: "cancelled" });
  expect(await prisma.pushNotification.findFirst()).toMatchObject({
    status: "cancelled",
    body: null,
  });
});
