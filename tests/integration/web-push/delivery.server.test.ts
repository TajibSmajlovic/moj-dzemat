import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { dispatchNow } from "#app/features/web-push/dispatcher.server";
import { queueNotification } from "#app/features/web-push/notification.server";
import { processReminders, wakeReminders } from "#app/features/web-push/reminders.server";
import { upsertPushSubscription } from "#app/features/web-push/subscription.server";
import { prisma } from "#app/server/db.server";

import { createPost, createPostEvent } from "../../factories";

const transport = vi.hoisted(() => ({
  status: 201,
  payload: vi.fn<(raw: string, ttl: number, urgency: string) => void>(),
  resolve: vi.fn(() => Promise.resolve([{ address: "8.8.8.8", family: 4 }])),
}));

vi.mock("#app/server/env.server", () => ({
  env: () => ({
    APP_URL: "https://example.org",
    WEB_PUSH_ENABLED: true,
    REMINDER_WAKE_SECRET: "x".repeat(32),
    WEB_PUSH_ENCRYPTION_KEYS: Buffer.alloc(32, 4).toString("base64url"),
  }),
}));
vi.mock("node:dns/promises", () => ({ lookup: transport.resolve }));
vi.mock("web-push", () => ({
  generateRequestDetails: (
    { endpoint }: { endpoint: string },
    payload: string,
    options: { TTL: number; urgency: string },
  ) => {
    transport.payload(payload, options.TTL, options.urgency);

    return { endpoint, method: "POST", headers: {} };
  },
}));
vi.mock("node:https", () => ({
  default: {
    request: (_endpoint: URL, _options: unknown, respond: (value: object) => void) => {
      const events = new EventTarget();

      return {
        on: events.addEventListener.bind(events),
        end() {
          respond({
            statusCode: transport.status,
            headers: {},
            destroy: () => events.dispatchEvent(new Event("close")),
          });
        },
      };
    },
  },
}));
const NO_CHOICES = { obituaries: false, news: false, reminders: false, announcements: false };
const due = new Date("2027-01-01T08:00Z");
const device = {
  endpoint: "https://push.example.org/device",
  p256dh: "fixture",
  auth: "fixture",
  expirationTime: null,
};

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-01T08:10Z"));
  transport.payload.mockClear();
  transport.status = 201;
  await upsertPushSubscription(device, { ...NO_CHOICES, reminders: true });
  await prisma.importantDate.create({
    data: {
      id: "jan",
      date: new Date("2027-01-01"),
      title: "Skupština",
      reminder: "same",
      nextReminderAt: due,
    },
  });
});
afterEach(() => {
  vi.useRealTimers();
});
it("sends once on duplicate wakes with the remaining TTL and clears the snapshot", async () => {
  await wakeReminders();
  await wakeReminders();
  expect(transport.payload).toHaveBeenCalledTimes(1);
  const [raw, ttl] = transport.payload.mock.calls[0]!;

  expect(ttl).toBe(3000);
  expect(JSON.parse(raw)).toMatchObject({
    v: 2,
    kind: "dates",
    id: "jan",
    day: "2027-01-01",
    title: "Skupština",
  });
  expect(await prisma.pushDelivery.findFirst()).toMatchObject({ status: "sent", attemptCount: 1 });
  expect(await prisma.pushNotification.findFirst()).toMatchObject({
    status: "completed",
    body: null,
  });
});
it("delivers an in-window reminder behind a full batch of expired dates", async () => {
  vi.setSystemTime(new Date("2027-01-01T08:55Z"));
  await prisma.importantDate.createMany({
    data: Array.from({ length: 100 }, (_, i) => ({
      id: "old" + i,
      title: "Old",
      date: new Date("2026-12-30"),
      reminder: "same" as const,
      nextReminderAt: new Date("2026-12-30T08:00Z"),
    })),
  });
  await wakeReminders();
  await vi.waitFor(
    () =>
      expect(transport.payload).toHaveBeenCalledWith(
        expect.stringContaining('"id":"jan"'),
        300,
        "normal",
      ),
    { timeout: 3000 },
  );
});

it("recovers a lost lease, retries a temporary error and retires a gone endpoint", async () => {
  transport.status = 503;
  await wakeReminders();
  expect(await prisma.pushDelivery.findFirst()).toMatchObject({ status: "retry" });
  await prisma.pushDelivery.updateMany({
    data: { status: "sending", leaseOwner: "lost", leaseExpiresAt: due },
  });
  transport.status = 410;
  await dispatchNow();
  expect(await prisma.pushSubscription.count()).toBe(0);
  expect(await prisma.pushDelivery.findFirst()).toMatchObject({
    status: "failed",
    resultCode: "subscription_gone",
    attemptCount: 2,
  });
});
it("does not transmit when the visitor opts out during endpoint resolution", async () => {
  transport.resolve.mockImplementationOnce(async () => {
    await upsertPushSubscription(device, { ...NO_CHOICES, news: true });

    return [{ address: "8.8.8.8", family: 4 }];
  });
  await wakeReminders();
  expect(transport.payload).not.toHaveBeenCalled();
  expect(await prisma.pushDelivery.findFirst()).toMatchObject({ status: "cancelled" });
});

it("wakes a sleeping phone for an obituary and an urgent message, but not for news", async () => {
  const post = await createPost({ status: "published" });
  const banner = await prisma.siteAnnouncement.create({
    data: { message: "Nema vode", isActive: true },
  });
  const notice = { id: post.id, body: "", path: "/", skipReason: null };

  await upsertPushSubscription(device, {
    ...NO_CHOICES,
    obituaries: true,
    news: true,
    announcements: true,
  });
  await prisma.$transaction((tx) =>
    queueNotification(
      tx,
      { source: "post", category: "obituaries", title: "Smrtovnica: Ime", ...notice },
      new Date(),
    ),
  );
  await prisma.$transaction((tx) =>
    queueNotification(
      tx,
      { source: "announcement", id: banner.id, message: "Nema vode" },
      new Date(),
    ),
  );
  const news = await createPost({ status: "published" });

  await prisma.$transaction((tx) =>
    queueNotification(
      tx,
      { source: "post", category: "news", title: "Akcija", ...notice, id: news.id },
      new Date(),
    ),
  );
  await dispatchNow();

  const sent = transport.payload.mock.calls.map(([raw, , urgency]) => [
    (JSON.parse(raw) as { title: string }).title,
    urgency,
  ]);

  expect(sent).toHaveLength(3);
  expect(sent).toEqual(
    expect.arrayContaining([
      ["Smrtovnica: Ime", "high"],
      ["Hitna poruka", "high"],
      ["Akcija", "normal"],
    ]),
  );
});

async function dueEvent() {
  await prisma.importantDate.deleteMany();
  const post = await createPost({
    title: "Druženje",
    status: "published",
    publishedAt: new Date("2026-12-30T10:00Z"),
  });
  const event = await createPostEvent({ postId: post.id, day: "2027-01-01", startMinute: 600 });

  await prisma.postEvent.update({
    where: { id: event.id },
    data: { reminder: "same", nextReminderAt: due },
  });

  return { post, event };
}

type DueEvent = Awaited<ReturnType<typeof dueEvent>>;

describe("a reminder of an event announced by a post", () => {
  it("names the event and opens its post", async () => {
    const { post } = await dueEvent();

    await wakeReminders();

    expect(transport.payload).toHaveBeenCalledTimes(1);
    expect(JSON.parse(transport.payload.mock.calls[0]![0])).toMatchObject({
      v: 1,
      title: "Druženje",
      body: "Danas: petak, 1. januar 2027. · u 10:00",
      url: `/objave/otvori/${post.id}`,
    });
  });

  it.each([
    [
      "its post is hidden",
      ({ post }: DueEvent) =>
        prisma.post.update({ where: { id: post.id }, data: { status: "draft" } }),
    ],
    [
      "it moves to another day",
      ({ event }: DueEvent) =>
        prisma.postEvent.update({
          where: { id: event.id },
          data: { day: new Date("2027-01-02") },
        }),
    ],
    [
      "it is removed",
      ({ event }: DueEvent) => prisma.postEvent.delete({ where: { id: event.id } }),
    ],
  ])("is not sent once %s", async (_, change) => {
    const created = await dueEvent();

    await processReminders(new Date());
    await change(created);
    await dispatchNow();

    expect(transport.payload).not.toHaveBeenCalled();
    expect(await prisma.pushNotification.findFirst()).toMatchObject({ status: "cancelled" });
  });
});
