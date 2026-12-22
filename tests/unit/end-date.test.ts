import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  changeEndDateOption,
  endDateFormValue,
  EndDateSchema,
  hasEnded,
  presetEndDate,
  savedEndDate,
} from "#app/lib/end-date";

const setNow = (instant: string) => vi.setSystemTime(new Date(instant));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-22T10:00:00Z") });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("hasEnded", () => {
  it.each([
    ["summer", "2026-09-13", "2026-09-13T21:59:59Z", "2026-09-13T22:00:00Z"],
    ["winter", "2026-12-18", "2026-12-18T22:59:59Z", "2026-12-18T23:00:00Z"],
    ["the spring clock change", "2026-03-29", "2026-03-29T21:59:59Z", "2026-03-29T22:00:00Z"],
    ["the autumn clock change", "2026-10-25", "2026-10-25T22:59:59Z", "2026-10-25T23:00:00Z"],
  ])("ends at Sarajevo midnight after the last day in %s", (_, day, lastSecond, midnight) => {
    const lastDay = new Date(`${day}T00:00:00Z`);

    setNow(lastSecond);
    expect(hasEnded(lastDay)).toBe(false);
    setNow(midnight);
    expect(hasEnded(lastDay)).toBe(true);
  });

  it("never ends without a last day", () => {
    setNow("2099-01-01T00:00:00Z");
    expect(hasEnded(null)).toBe(false);
  });
});

describe("EndDateSchema", () => {
  it("reads a last day from today on, and no limit", () => {
    expect(EndDateSchema.parse("2026-12-22")).toEqual(new Date("2026-12-22T00:00:00Z"));
    expect(EndDateSchema.parse("none")).toBeNull();
  });

  it.each([
    [undefined, "Odaberite posljednji dan."],
    ["2026-02-30", "Unesite ispravan datum."],
    ["2026-12-21", "Odaberite današnji ili kasniji datum."],
  ])("refuses %s", (value, message) => {
    expect(EndDateSchema.safeParse(value).error?.issues.map((issue) => issue.message)).toEqual([
      message,
    ]);
  });
});

describe("the editor's choice", () => {
  it("submits the last day of a preset", () => {
    expect(endDateFormValue(presetEndDate("7"))).toBe("2026-12-29");
    expect(endDateFormValue(presetEndDate("30"))).toBe("2027-01-21");
  });

  it("keeps a saved last day when the form is saved again later", () => {
    const lastDay = new Date("2026-12-29T00:00:00Z");

    setNow("2026-12-27T10:00:00Z");
    expect(endDateFormValue(savedEndDate(lastDay))).toBe("2026-12-29");
    expect(endDateFormValue(savedEndDate(null))).toBe("none");
  });

  it("starts a chosen date from the preset's last day", () => {
    expect(changeEndDateOption(presetEndDate("7"), "date")).toEqual({
      option: "date",
      day: "2026-12-29",
    });
  });
});
