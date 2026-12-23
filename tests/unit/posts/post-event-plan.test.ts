import { describe, expect, it } from "vitest";

import { planPostEvents } from "#app/features/posts/admin/post-event-plan";
import type { SubmittedPostEvent } from "#app/features/posts/post-event-schema";

const TODAY = "2026-12-22";
const NOON = new Date("2026-12-22T11:00:00Z");
const NO_REMINDER = { reminder: "none", nextReminderAt: null } as const;

type Reminder = SubmittedPostEvent["reminder"];

function row(id: string | null, day: string, reminder: Reminder = "none"): SubmittedPostEvent {
  return { id, day, time: { kind: "unstated" }, location: null, reminder };
}

function plan(
  stored: ({ id: string; day: string } & Partial<StoredReminder>)[],
  submitted: SubmittedPostEvent[],
  schedulingEnabled = true,
) {
  return planPostEvents({
    stored: stored.map((event) => ({ ...NO_REMINDER, ...event })),
    submitted,
    schedulingEnabled,
    now: NOON,
  });
}

type StoredReminder = { reminder: "none" | "previous" | "same"; nextReminderAt: Date | null };

describe("planPostEvents", () => {
  it("keeps the row of a moved event, adds new rows and removes missing ones", () => {
    const result = plan(
      [
        { id: "kept", day: "2026-12-30" },
        { id: "removed", day: "2026-12-31" },
      ],
      [row("kept", "2027-01-05"), row(null, "2027-01-06")],
    );

    expect(result).toEqual({
      kind: "ok",
      create: [{ day: "2027-01-06", time: { kind: "unstated" }, location: null, ...NO_REMINDER }],
      update: [
        {
          id: "kept",
          event: {
            day: "2027-01-05",
            time: { kind: "unstated" },
            location: null,
            ...NO_REMINDER,
          },
        },
      ],
      deleteIds: ["removed"],
    });
  });

  it("refuses a past day the editor sets now and names its row", () => {
    const stored = [{ id: "old", day: "2026-12-30" }];

    expect(plan(stored, [row(null, TODAY), row("old", "2026-01-05")])).toEqual({
      kind: "refused",
      refusals: [{ row: 1, field: "day", message: "Datum je prošao. Provjerite godinu." }],
    });
    expect(plan(stored, [row(null, "2026-12-21")])).toMatchObject({
      refusals: [{ row: 0, field: "day" }],
    });
  });

  it("saves a post whose event has already passed", () => {
    const result = plan([{ id: "old", day: "2026-09-12" }], [row("old", "2026-09-12")]);

    expect(result).toMatchObject({ kind: "ok", update: [{ id: "old" }], deleteIds: [] });
  });

  it("turns an id the post does not have into a new row", () => {
    const result = plan([], [row("someone-elses", "2027-01-05")]);

    expect(result).toMatchObject({ kind: "ok", create: [{ day: "2027-01-05" }], update: [] });
  });

  it("updates a repeated id once and keeps the other row", () => {
    const result = plan(
      [{ id: "one", day: "2027-01-05" }],
      [row("one", "2027-01-05"), row("one", "2027-01-06")],
    );

    expect(result).toMatchObject({
      update: [{ id: "one", event: { day: "2027-01-05" } }],
      create: [{ day: "2027-01-06" }],
    });
  });

  it("schedules the evening before and the morning of an event", () => {
    const result = plan([], [row(null, "2027-01-05", "previous"), row(null, "2027-01-05", "same")]);

    expect(result).toMatchObject({
      create: [
        { reminder: "previous", nextReminderAt: new Date("2027-01-04T17:00:00Z") },
        { reminder: "same", nextReminderAt: new Date("2027-01-05T08:00:00Z") },
      ],
    });
  });

  it("refuses a reminder whose send time has passed and names its row", () => {
    expect(plan([], [row(null, "2027-01-05"), row(null, TODAY, "same")])).toEqual({
      kind: "refused",
      refusals: [
        {
          row: 1,
          field: "reminder",
          message: "Vrijeme podsjetnika je prošlo. Odaberite drugi termin.",
        },
      ],
    });
  });

  it("saves an event whose reminder was already sent without sending it again", () => {
    const sent = { id: "sent", day: TODAY, reminder: "same", nextReminderAt: null } as const;

    expect(plan([sent], [row("sent", TODAY, "same")])).toMatchObject({
      kind: "ok",
      update: [{ id: "sent", event: { reminder: "same", nextReminderAt: null } }],
    });
  });

  it("keeps a stored reminder and moves it with the event when the form has no choice", () => {
    const stored = {
      id: "one",
      day: "2027-01-05",
      reminder: "previous",
      nextReminderAt: new Date("2027-01-04T17:00:00Z"),
    } as const;

    expect(plan([stored], [row("one", "2027-01-08", null)])).toMatchObject({
      update: [
        {
          id: "one",
          event: { reminder: "previous", nextReminderAt: new Date("2027-01-07T17:00:00Z") },
        },
      ],
    });
  });

  it("refuses a new reminder while reminders cannot be sent", () => {
    expect(plan([], [row(null, "2027-01-05", "same")], false)).toMatchObject({
      refusals: [{ row: 0, field: "reminder", message: "Podsjetnici nisu dostupni." }],
    });
  });
});
