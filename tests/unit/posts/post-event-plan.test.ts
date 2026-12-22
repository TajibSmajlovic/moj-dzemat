import { describe, expect, it } from "vitest";

import { planPostEvents } from "#app/features/posts/admin/post-event-plan";
import type { SubmittedPostEvent } from "#app/features/posts/post-event-schema";

const TODAY = "2026-12-22";

function row(id: string | null, day: string): SubmittedPostEvent {
  return { id, day, time: { kind: "unstated" }, location: null };
}

function plan(stored: { id: string; day: string }[], submitted: SubmittedPostEvent[]) {
  return planPostEvents({ stored, submitted, todayYmd: TODAY });
}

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
      create: [{ day: "2027-01-06", time: { kind: "unstated" }, location: null }],
      update: [
        { id: "kept", event: { day: "2027-01-05", time: { kind: "unstated" }, location: null } },
      ],
      deleteIds: ["removed"],
    });
  });

  it("refuses a past day the editor sets now and names its row", () => {
    const stored = [{ id: "old", day: "2026-12-30" }];

    expect(plan(stored, [row(null, TODAY), row("old", "2026-01-05")])).toEqual({
      kind: "past",
      rows: [1],
    });
    expect(plan(stored, [row(null, "2026-12-21")])).toEqual({ kind: "past", rows: [0] });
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
});
