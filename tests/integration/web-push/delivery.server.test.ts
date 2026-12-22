import { afterEach, beforeEach, it, expect, vi } from "vitest";

import { dispatchNow } from "#app/features/web-push/dispatcher.server";
import { wakeReminders } from "#app/features/web-push/reminders.server";
import { upsertPushSubscription } from "#app/features/web-push/subscription.server";
import { prisma } from "#app/server/db.server";

const transport = vi.hoisted(() => ({
  status: 201,
  payload: vi.fn<(raw: string, ttl: number) => void>(),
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
    options: { TTL: number },
  ) => {
    transport.payload(payload, options.TTL);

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
  await upsertPushSubscription(device, { dates: true, posts: false, announcements: false });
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
      expect(transport.payload).toHaveBeenCalledWith(expect.stringContaining('"id":"jan"'), 300),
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
    await upsertPushSubscription(device, { dates: false, posts: true, announcements: false });

    return [{ address: "8.8.8.8", family: 4 }];
  });
  await wakeReminders();
  expect(transport.payload).not.toHaveBeenCalled();
  expect(await prisma.pushDelivery.findFirst()).toMatchObject({ status: "cancelled" });
});
