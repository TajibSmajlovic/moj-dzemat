import { createECDH } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

import { action } from "#app/routes/resources.web-push.subscription";
import { prisma } from "#app/server/db.server";
import type * as EnvModule from "#app/server/env.server";

import { testUrl } from "../../helpers/route";

vi.mock("#app/server/env.server", async (importOriginal) => {
  const actual = await importOriginal<typeof EnvModule>();
  const overrides = {
    WEB_PUSH_ENABLED: true,
    WEB_PUSH_ENCRYPTION_KEYS: Buffer.alloc(32, 7).toString("base64url"),
    REMINDER_WAKE_SECRET: "r".repeat(32),
  };

  return { ...actual, env: () => ({ ...actual.env(), ...overrides }) };
});
vi.mock("node:dns/promises", () => ({
  lookup: () => Promise.resolve([{ address: "8.8.8.8", family: 4 }]),
}));

const ENDPOINT = testUrl("/resources/web-push/subscription");

const keys = createECDH("prime256v1");

keys.setPrivateKey(Buffer.alloc(32, 3));
const subscription = {
  endpoint: "https://push.example.com/send/device",
  expirationTime: null,
  keys: {
    p256dh: keys.getPublicKey().toString("base64url"),
    auth: Buffer.alloc(16, 2).toString("base64url"),
  },
};

function put(body: Record<string, unknown>): Promise<Response> {
  const request = new Request(ENDPOINT, {
    method: "PUT",
    headers: { origin: new URL(ENDPOINT).origin, "content-type": "application/json" },
    body: JSON.stringify({ ...subscription, ...body }),
  });

  return action({ request } as Parameters<typeof action>[0]);
}

const stored = () =>
  prisma.pushSubscription.findMany({
    select: { obituaries: true, news: true, reminders: true, announcements: true },
  });

describe("web push subscription route", () => {
  it("saves a visitor's chosen categories and echoes them back", async () => {
    const choices = { obituaries: false, news: false, reminders: true, announcements: true };

    const response = await put({ preferences: choices });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(choices);
    expect(await stored()).toEqual([choices]);
  });

  it("keeps the stored choices when a worker refreshes the subscription", async () => {
    const choices = { obituaries: true, news: false, reminders: false, announcements: true };

    await put({ preferences: choices });

    const response = await put({ sync: true });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(choices);
    expect(await stored()).toEqual([choices]);
  });

  it("subscribes a worker from before notification choices to every post", async () => {
    const response = await put({});

    expect(response.status).toBe(204);
    expect(await stored()).toEqual([
      { obituaries: true, news: true, reminders: false, announcements: false },
    ]);
  });

  it("does not create a legacy subscription for an invalid sync request", async () => {
    const response = await put({ sync: "true" });

    expect(response.status).toBe(400);
    expect(await stored()).toEqual([]);
  });

  it("rejects choices that turn every category off", async () => {
    const response = await put({
      preferences: { obituaries: false, news: false, reminders: false, announcements: false },
    });

    expect(response.status).toBe(400);
    expect(await stored()).toEqual([]);
  });
});
