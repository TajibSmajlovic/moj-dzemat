import { describe, expect, it } from "vitest";

import {
  compareEvents,
  eventLine,
  eventTimeLabel,
  toPostEvent,
  type EventTime,
  type PostEvent,
} from "#app/features/posts/post-event";

const STORED = {
  id: "event-1",
  day: new Date("2027-01-02T00:00:00.000Z"),
  startMinute: null,
  endMinute: null,
  afterPrayer: null,
  location: null,
};

function event(id: string, day: string, time: EventTime): PostEvent {
  return { id, day, time, location: null };
}

describe("eventLine", () => {
  it("names the day, both clock times and the place", () => {
    const registration = toPostEvent({
      ...STORED,
      startMinute: 9 * 60,
      endMinute: 13 * 60 + 5,
      location: "Mekteb, prizemlje",
    });

    expect(eventLine(registration)).toBe(
      "subota, 2. januar 2027. · 09:00–13:05 · Mekteb, prizemlje",
    );
  });

  it("names the prayer without a clock time", () => {
    const mevlud = toPostEvent({ ...STORED, afterPrayer: "jacija" });

    expect(eventLine(mevlud)).toBe("subota, 2. januar 2027. · poslije jacije");
  });

  it("shows only the day when neither a time nor a place is stated", () => {
    expect(eventLine(toPostEvent(STORED))).toBe("subota, 2. januar 2027.");
  });
});

describe("eventTimeLabel", () => {
  it("reads naturally when only the start is known", () => {
    expect(eventTimeLabel({ kind: "clock", start: 0, end: null })).toBe("u 00:00");
  });

  it("does not call the podne prayer the afternoon", () => {
    expect(eventTimeLabel({ kind: "prayer", prayer: "podne" })).toBe("poslije podne-namaza");
  });
});

describe("compareEvents", () => {
  it("orders by day, then unstated, clock and prayer times through the day", () => {
    const events = [
      event("next-day", "2027-01-03", { kind: "unstated" }),
      event("after-jacija", "2027-01-02", { kind: "prayer", prayer: "jacija" }),
      event("morning", "2027-01-02", { kind: "clock", start: 9 * 60, end: null }),
      event("after-podne", "2027-01-02", { kind: "prayer", prayer: "podne" }),
      event("unstated", "2027-01-02", { kind: "unstated" }),
    ];

    events.sort(compareEvents);

    expect(events.map(({ id }) => id)).toEqual([
      "unstated",
      "morning",
      "after-podne",
      "after-jacija",
      "next-day",
    ]);
  });
});
