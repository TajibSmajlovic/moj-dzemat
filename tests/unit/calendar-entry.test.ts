import { describe, expect, it } from "vitest";

import { calendarFile, googleCalendarHref, type CalendarEntry } from "#app/lib/calendar-entry";

const ENTRY: CalendarEntry = {
  uid: "event-1@example.ba",
  title: "Upis u mekteb",
  notes: "Provjerite objavu: https://example.ba/objave/otvori/post-1",
  url: "https://example.ba/objave/otvori/post-1",
  location: "Mekteb, prizemlje; ulaz A",
  updatedAt: new Date("2026-12-22T10:00:00.000Z"),
  when: {
    kind: "clock",
    start: new Date("2027-01-02T08:00:00.000Z"),
    end: new Date("2027-01-02T12:00:00.000Z"),
  },
};

/** Undoes line folding the way a calendar app does. */
function lines(file: string) {
  return file.replaceAll("\r\n ", "").split("\r\n");
}

describe("calendarFile", () => {
  it("describes an event with a start and an end", () => {
    expect(lines(calendarFile(ENTRY))).toEqual([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Moj Dzemat//Termini//BS",
      "BEGIN:VEVENT",
      "UID:event-1@example.ba",
      "DTSTAMP:20261222T100000Z",
      "DTSTART:20270102T080000Z",
      "DTEND:20270102T120000Z",
      "SUMMARY:Upis u mekteb",
      "DESCRIPTION:Provjerite objavu: https://example.ba/objave/otvori/post-1",
      String.raw`LOCATION:Mekteb\, prizemlje\; ulaz A`,
      "URL:https://example.ba/objave/otvori/post-1",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ]);
  });

  it("does not invent an end or a clock time", () => {
    const openEnded = calendarFile({
      ...ENTRY,
      when: { kind: "clock", start: new Date("2027-01-02T08:00:00.000Z"), end: null },
    });
    const allDay = calendarFile({ ...ENTRY, when: { kind: "day", day: "2026-12-31" } });

    expect(lines(openEnded).filter((line) => line.startsWith("DT"))).toEqual([
      "DTSTAMP:20261222T100000Z",
      "DTSTART:20270102T080000Z",
    ]);
    expect(lines(allDay).filter((line) => line.startsWith("DT"))).toEqual([
      "DTSTAMP:20261222T100000Z",
      "DTSTART;VALUE=DATE:20261231",
      "DTEND;VALUE=DATE:20270101",
    ]);
  });

  it("folds long lines at 75 octets without breaking a letter", () => {
    const title = "Šćđž čas ".repeat(20).trim();
    const file = calendarFile({ ...ENTRY, title });
    const sizes = file.split("\r\n").map((line) => new TextEncoder().encode(line).length);

    expect(Math.max(...sizes)).toBeLessThanOrEqual(75);
    expect(lines(file)).toContain(`SUMMARY:${title}`);
  });

  it("keeps a line break in the title from adding a property", () => {
    const file = calendarFile({ ...ENTRY, title: "Prvi\r\nATTACH:https://example.com" });

    expect(lines(file)).toContain(String.raw`SUMMARY:Prvi\nATTACH:https://example.com`);
  });
});

function googleParams(when: CalendarEntry["when"]) {
  return Object.fromEntries(new URL(googleCalendarHref({ ...ENTRY, when })).searchParams);
}

describe("googleCalendarHref", () => {
  it("prefills the event", () => {
    expect(googleParams(ENTRY.when)).toEqual({
      action: "TEMPLATE",
      text: "Upis u mekteb",
      dates: "20270102T080000Z/20270102T120000Z",
      details: "Provjerite objavu: https://example.ba/objave/otvori/post-1",
      location: "Mekteb, prizemlje; ulaz A",
    });
  });

  it("repeats an open start and gives a whole day its exclusive end", () => {
    const start = new Date("2027-01-02T08:00:00.000Z");

    expect(googleParams({ kind: "clock", start, end: null }).dates).toBe(
      "20270102T080000Z/20270102T080000Z",
    );
    expect(googleParams({ kind: "day", day: "2026-12-31" }).dates).toBe("20261231/20270101");
  });
});
