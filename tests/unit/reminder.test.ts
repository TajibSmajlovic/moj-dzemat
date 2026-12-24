import { afterEach, expect, it, vi } from "vitest";

import { nextReminder, reminderHint } from "#app/lib/reminder";

import clock from "../../ops/reminder-clock/worker";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it.each([
  ["2026-03-29", "2026-03-29T07:00:00.000Z", "2026-03-28T17:00:00.000Z"],
  ["2026-10-25", "2026-10-25T08:00:00.000Z", "2026-10-24T16:00:00.000Z"],
  ["2027-01-01", "2027-01-01T08:00:00.000Z", "2026-12-31T17:00:00.000Z"],
])("uses the Sarajevo offset on the send day for %s", (day, same, previous) => {
  const now = new Date("2026-01-01");

  expect(nextReminder(day, false, "same", now)?.toISOString()).toBe(same);
  expect(nextReminder(day, false, "previous", now)?.toISOString()).toBe(previous);
  expect(nextReminder(day, false, "none", now)).toBeNull();
});
it("skips missing leap days and past one-off dates", () => {
  const now = new Date("2026-01-01");

  expect(nextReminder("2024-02-29", true, "same", now)).toEqual(new Date("2028-02-29T08:00:00Z"));
  expect(nextReminder("2024-02-29", false, "same", now)).toBeNull();
});
it("wakes only during the two local hours with an empty authenticated POST", async () => {
  const request = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));

  vi.stubGlobal("fetch", request);
  vi.useFakeTimers();

  for (const time of [
    "2026-07-04T07:00Z",
    "2026-07-04T08:00Z",
    "2026-12-12T16:00Z",
    "2026-12-12T17:55Z",
  ]) {
    vi.setSystemTime(new Date(time));
    await clock.scheduled(
      { scheduledTime: Date.now() },
      { APP_URL: "https://example.org", REMINDER_WAKE_SECRET: "test" },
    );
  }

  expect(request).toHaveBeenCalledTimes(2);
  expect(request).toHaveBeenCalledWith(
    new URL("https://example.org/resources/web-push/reminders"),
    { method: "POST", headers: { Authorization: "Bearer test" }, redirect: "error" },
  );
});

it("answers while the editor is still typing the year", () => {
  // Typing 2027 into a date field passes through the year 0202.
  expect(
    reminderHint({
      date: "0202-06-06",
      timing: "same",
      now: new Date("2026-12-24T10:00:00Z"),
    }),
  ).toBe("Za ovaj datum više nema termina za slanje.");
});
