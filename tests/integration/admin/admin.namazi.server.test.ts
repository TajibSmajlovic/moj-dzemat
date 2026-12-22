import { href } from "react-router";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loader as homeLoader } from "#app/routes/_public._index";
import { loader as adminLoader } from "#app/routes/admin";
import { action, loader } from "#app/routes/admin.namazi";
import { prisma } from "#app/server/db.server";

import { expectData, statusOf } from "../../helpers/action-result";
import { createAdminSession, type AdminRouteContext } from "../../helpers/auth";
import { callAction, callLoader, testUrl } from "../../helpers/route";

const ENDPOINT = testUrl(href("/admin/namazi"));

let context: AdminRouteContext;

beforeEach(async () => {
  ({ context } = await createAdminSession());
  vi.useFakeTimers({ now: new Date("2026-12-22T12:00:00Z"), toFake: ["Date"] });
});

afterEach(() => {
  vi.useRealTimers();
});

function save(values: Record<string, string>) {
  const formData = new FormData();

  for (const [name, value] of Object.entries(values)) formData.set(name, value);

  return callAction(action, { url: ENDPOINT, formData, context });
}

const homePrayers = async () =>
  expectData(await callLoader(homeLoader, { url: testUrl("/") })).prayers;

const savedAt = (updatedAt: string) => prisma.prayerTimes.updateMany({ data: { updatedAt } });

async function sabahReminders() {
  const page = expectData(await callLoader(loader, { url: ENDPOINT, context }));
  const menu = expectData(await callLoader(adminLoader, { url: ENDPOINT, context }));

  return { page: page.lastSaved?.checkSabah, menu: menu.checkSabah };
}

describe("prayer times", () => {
  it("appear on the home page once an editor enters them", async () => {
    expect(await homePrayers()).toEqual([]);

    expect(
      statusOf(
        await save({
          sabahMinute: "06:15",
          dzumaWinterMinute: "12:00",
          dzumaSummerMinute: "13:00",
        }),
      ),
    ).toBe(302);

    const shown = [
      { name: "Sabah", when: "06:15" },
      { name: "Džuma", when: "12:00" },
    ];

    expect(await homePrayers()).toEqual(shown);
    expect(expectData(await callLoader(loader, { url: ENDPOINT, context })).shownToday).toEqual(
      shown,
    );
  });

  it("replace the earlier ones and disappear when a field is emptied", async () => {
    await save({ sabahMinute: "06:15" });
    await save({ sabahMinute: "05:30" });
    expect(await homePrayers()).toEqual([{ name: "Sabah", when: "05:30" }]);

    await save({ sabahMinute: "" });
    expect(await homePrayers()).toEqual([]);
    expect(await prisma.prayerTimes.count()).toBe(1);
  });

  it("stay as they were when a new entry is incomplete", async () => {
    await save({ sabahMinute: "06:15" });

    expect(statusOf(await save({ sabahMinute: "05:30", dzumaWinterMinute: "12:00" }))).toBe(400);
    expect(await homePrayers()).toEqual([{ name: "Sabah", when: "06:15" }]);
  });

  it("ask for another look at sabah after sixty days, until someone saves them again", async () => {
    await save({ sabahMinute: "06:15" });
    await savedAt("2026-10-24T12:00:00Z");
    expect(await sabahReminders()).toEqual({ page: false, menu: false });

    await savedAt("2026-10-23T12:00:00Z");
    expect(await sabahReminders()).toEqual({ page: true, menu: true });

    await save({ sabahMinute: "06:15" });
    expect(await sabahReminders()).toEqual({ page: false, menu: false });
  });

  it("need no other look without a time for sabah", async () => {
    await save({ dzumaWinterMinute: "12:00", dzumaSummerMinute: "13:00" });
    await savedAt("2026-01-01T12:00:00Z");
    expect(await sabahReminders()).toEqual({ page: false, menu: false });
  });
});
