import { href } from "react-router";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { processReminders } from "#app/features/web-push/reminders.server";
import { dateToYmd, getTodayYmd, ymdToUtcDate } from "#app/lib/date";
import {
  action as importantDatesAction,
  loader as importantDatesLoader,
} from "#app/routes/admin.vazni-datumi";
import { prisma } from "#app/server/db.server";
import type * as EnvModule from "#app/server/env.server";

import { createImportantDate } from "../../factories";
import { expectData, payloadOf, statusOf } from "../../helpers/action-result";
import { createAdminSession, type AdminRouteContext } from "../../helpers/auth";
import { withHoneypot } from "../../helpers/honeypot";
import { callAction as runAction, callLoader as runLoader, testUrl } from "../../helpers/route";

const environment = vi.hoisted(() => ({ overrides: {} }));

vi.mock("#app/server/env.server", async (importOriginal) => {
  const actual = await importOriginal<typeof EnvModule>();

  return { ...actual, env: () => ({ ...actual.env(), ...environment.overrides }) };
});

const ENDPOINT = testUrl(href("/admin/vazni-datumi"));

const callAction = (formData: FormData, context: AdminRouteContext) =>
  runAction(importantDatesAction, { url: ENDPOINT, formData, context });

function callReminderAction(formData: FormData, context: AdminRouteContext) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-17T10:00:00Z"));

  return callAction(formData, context);
}

function updateForm(id: string, date: string, reminder?: string): FormData {
  const formData = new FormData();

  formData.set("intent", "update");
  formData.set("id", id);
  formData.set("title", "Iftar");
  formData.set("date", date);

  if (reminder) {
    formData.set("reminder", reminder);
  }

  return withHoneypot(formData);
}

const callLoader = (context: AdminRouteContext) =>
  runLoader(importantDatesLoader, { url: ENDPOINT, context });

// today + offsetDays as a "YYYY-MM-DD" string (UTC calendar math).
function ymdFromToday(offsetDays: number): string {
  const today = ymdToUtcDate(getTodayYmd());

  if (!today) throw new Error("getTodayYmd() did not produce a valid YMD");

  const shifted = new Date(today);

  shifted.setUTCDate(shifted.getUTCDate() + offsetDays);

  return dateToYmd(shifted);
}

type ConformReply = {
  result: { error: Record<string, string[] | undefined> };
};

describe("admin important dates route", () => {
  let context: AdminRouteContext;

  beforeEach(async () => {
    ({ context } = await createAdminSession());
  });

  it("returns upcoming dates first (nearest first), then past dates (most recent first)", async () => {
    await createImportantDate({ title: "Plus 5", date: ymdFromToday(5) });
    await createImportantDate({ title: "Plus 1", date: ymdFromToday(1) });
    await createImportantDate({ title: "Minus 3", date: ymdFromToday(-3) });
    await createImportantDate({ title: "Minus 10", date: ymdFromToday(-10) });

    const result = expectData(await callLoader(context));

    expect(result.importantDates.map((row) => row.title)).toEqual([
      "Plus 1",
      "Plus 5",
      "Minus 3",
      "Minus 10",
    ]);
  });

  it("inserts a row and redirects", async () => {
    const formData = new FormData();

    formData.set("intent", "create");
    formData.set("title", "Bajram namaz");
    formData.set("date", "2026-06-16");
    formData.set("description", "Klanja se u 06:00.");
    formData.set("recursYearly", "on");
    withHoneypot(formData);

    const result = await callAction(formData, context);

    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(302);

    const inserted = await prisma.importantDate.findFirst({
      where: { title: "Bajram namaz" },
    });

    expect(inserted?.description).toBe("Klanja se u 06:00.");
    expect(inserted?.date.toISOString()).toBe("2026-06-16T00:00:00.000Z");
    expect(inserted?.recursYearly).toBe(true);
  });

  it("returns 400 with a field error when the date is invalid", async () => {
    const formData = new FormData();

    formData.set("intent", "create");
    formData.set("title", "Neispravan datum");
    formData.set("date", "2026-02-30");
    withHoneypot(formData);

    const result = await callAction(formData, context);

    expect(statusOf(result)).toBe(400);
    const body = payloadOf<ConformReply>(result);

    expect(body.result.error.date?.[0]).toMatch(/ispravan datum/i);
  });

  it("returns 400 with a field error when the title is missing", async () => {
    const formData = new FormData();

    formData.set("intent", "create");
    formData.set("title", " ".repeat(3));
    formData.set("date", "2026-06-16");
    withHoneypot(formData);

    const result = await callAction(formData, context);

    expect(statusOf(result)).toBe(400);
    const body = payloadOf<ConformReply>(result);

    expect(body.result.error.title?.[0]).toMatch(/obavezan/i);
  });

  it("changes the title, date, description, and recurrence of an existing row", async () => {
    const existing = await createImportantDate({
      title: "Stari naslov",
      date: "2026-06-16",
      description: "Stari opis.",
    });

    const formData = new FormData();

    formData.set("intent", "update");
    formData.set("id", existing.id);
    formData.set("title", "Novi naslov");
    formData.set("date", "2026-07-20");
    formData.set("description", "Novi opis.");
    formData.set("recursYearly", "on");
    withHoneypot(formData);

    const result = await callAction(formData, context);

    expect((result as Response).status).toBe(302);

    const updated = await prisma.importantDate.findUnique({ where: { id: existing.id } });

    expect(updated).toMatchObject({
      title: "Novi naslov",
      description: "Novi opis.",
      recursYearly: true,
    });
    expect(updated?.date.toISOString()).toBe("2026-07-20T00:00:00.000Z");
  });

  it("removes the target row and leaves the rest untouched", async () => {
    const keeper = await createImportantDate({ title: "Ostaje", date: "2026-06-16" });
    const victim = await createImportantDate({ title: "Briše se", date: "2026-07-01" });

    const formData = new FormData();

    formData.set("intent", "delete");
    formData.set("id", victim.id);
    withHoneypot(formData);

    await callAction(formData, context);

    expect(await prisma.importantDate.findUnique({ where: { id: victim.id } })).toBeNull();
    expect(await prisma.importantDate.findUnique({ where: { id: keeper.id } })).not.toBeNull();
  });

  it("confirms the deletion also when someone else already deleted the date", async () => {
    const importantDate = await createImportantDate({ title: "Briše se", date: "2026-07-01" });

    await prisma.importantDate.delete({ where: { id: importantDate.id } });

    const formData = new FormData();

    formData.set("intent", "delete");
    formData.set("id", importantDate.id);
    withHoneypot(formData);

    expect(await callAction(formData, context)).toMatchObject({
      toast: { description: "Važan datum je obrisan." },
    });
  });

  describe("reminder schedule", () => {
    const remindersOn = { WEB_PUSH_ENABLED: true, REMINDER_WAKE_SECRET: "x".repeat(32) };

    afterEach(() => {
      vi.useRealTimers();
      environment.overrides = {};
    });

    it("does not promise a second send after a one-off reminder was processed", async () => {
      environment.overrides = remindersOn;
      const row = await prisma.importantDate.create({
        data: {
          title: "Iftar",
          date: new Date("2026-12-20"),
          reminder: "previous",
          nextReminderAt: new Date("2026-12-19T17:00:00Z"),
        },
      });
      const form = updateForm(row.id, "2026-12-20", "same");

      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-19T17:05:00Z"));
      await processReminders(new Date());
      const result = await callAction(form, context);

      expect(statusOf(result)).toBe(302);
      const { importantDates } = expectData(await callLoader(context));

      expect(await prisma.pushNotification.count()).toBe(1);
      expect(importantDates[0]?.reminder).toBe("same");
      expect(importantDates[0]?.nextReminderAt).toBeNull();
    });

    it("saves a date change while reminders are off, even if its old slot has passed", async () => {
      environment.overrides = { WEB_PUSH_ENABLED: false };
      const existing = await prisma.importantDate.create({
        data: {
          title: "Iftar",
          date: new Date("2026-12-20T00:00:00Z"),
          reminder: "previous",
          nextReminderAt: new Date("2026-12-19T17:00:00Z"),
        },
      });

      const result = await callReminderAction(updateForm(existing.id, "2026-12-10"), context);

      expect(statusOf(result)).toBe(302);
      expect(await prisma.importantDate.findUnique({ where: { id: existing.id } })).toMatchObject({
        date: new Date("2026-12-10T00:00:00Z"),
        reminder: "previous",
        nextReminderAt: null,
      });
    });

    it("corrects a past date that has a reminder without asking for a new slot", async () => {
      environment.overrides = remindersOn;
      const existing = await prisma.importantDate.create({
        data: { title: "Iftar", date: new Date("2026-12-01T00:00:00Z"), reminder: "same" },
      });

      const result = await callReminderAction(
        updateForm(existing.id, "2026-12-02", "same"),
        context,
      );

      expect(statusOf(result)).toBe(302);
      expect(await prisma.importantDate.findUnique({ where: { id: existing.id } })).toMatchObject({
        date: new Date("2026-12-02T00:00:00Z"),
        nextReminderAt: null,
      });
    });

    it("rejects an upcoming date whose chosen reminder time has already passed", async () => {
      environment.overrides = remindersOn;
      const existing = await prisma.importantDate.create({
        data: { title: "Iftar", date: new Date("2026-12-25T00:00:00Z") },
      });

      const result = await callReminderAction(
        updateForm(existing.id, "2026-12-17", "same"),
        context,
      );

      expect(statusOf(result)).toBe(400);
      expect(payloadOf<ConformReply>(result).result.error.reminder).toEqual([
        "Vrijeme podsjetnika je prošlo. Odaberite drugi termin.",
      ]);
    });

    it("schedules the next Sarajevo slot for an upcoming date", async () => {
      environment.overrides = remindersOn;
      const existing = await prisma.importantDate.create({
        data: { title: "Iftar", date: new Date("2026-12-25T00:00:00Z") },
      });

      const result = await callReminderAction(
        updateForm(existing.id, "2026-12-20", "previous"),
        context,
      );

      expect(statusOf(result)).toBe(302);
      expect(await prisma.importantDate.findUnique({ where: { id: existing.id } })).toMatchObject({
        reminder: "previous",
        nextReminderAt: new Date("2026-12-19T17:00:00Z"),
      });
    });
  });
});
