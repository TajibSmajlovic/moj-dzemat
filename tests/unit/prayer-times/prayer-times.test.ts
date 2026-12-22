import { describe, expect, it } from "vitest";

import { shownPrayers, type PrayerTimes } from "#app/features/prayer-times/prayer-times";

const day = (ymd: string) => new Date(`${ymd}T00:00:00Z`);

const NOTHING: PrayerTimes = {
  sabahMinute: null,
  dzumaWinterMinute: null,
  dzumaSummerMinute: null,
  teravijaMinute: null,
  teravijaFrom: null,
  teravijaUntil: null,
  bajramMinute: null,
  bajramOn: null,
};
const DZUMA = { ...NOTHING, dzumaWinterMinute: 12 * 60, dzumaSummerMinute: 13 * 60 };
const TERAVIJA = {
  ...NOTHING,
  teravijaMinute: 19 * 60 + 30,
  teravijaFrom: day("2027-02-07"),
  teravijaUntil: day("2027-03-07"),
};
const BAJRAM = { ...NOTHING, bajramMinute: 6 * 60 + 50, bajramOn: day("2027-03-09") };

describe("shownPrayers", () => {
  it("shows nothing until a time is entered", () => {
    expect(shownPrayers(NOTHING, "2026-12-22")).toEqual([]);
  });

  it("keeps sabah and džuma in the order of the day", () => {
    expect(shownPrayers({ ...DZUMA, sabahMinute: 6 * 60 + 5 }, "2026-12-22")).toEqual([
      { name: "Sabah", when: "06:05" },
      { name: "Džuma", when: "12:00" },
    ]);
  });

  // In 2027 the clocks move on Sunday, March 28 and Sunday, October 31.
  it.each([
    ["2027-03-26", "12:00"], // The last Friday of winter time.
    ["2027-03-27", "13:00"], // Saturday before the change: the next džuma is a summer one.
    ["2027-10-29", "13:00"], // The last Friday of summer time.
    ["2027-10-30", "12:00"],
  ])("on %s shows the time of the next džuma, %s", (today, when) => {
    expect(shownPrayers(DZUMA, today)).toEqual([{ name: "Džuma", when }]);
  });

  it.each([
    ["2027-02-06", []],
    ["2027-02-07", [{ name: "Teravija", when: "19:30" }]],
    ["2027-03-07", [{ name: "Teravija", when: "19:30" }]],
    ["2027-03-08", []],
  ])("shows teravija only from the first to the last one (%s)", (today, expected) => {
    expect(shownPrayers(TERAVIJA, today)).toEqual(expected);
  });

  it.each([
    ["2027-03-01", []],
    ["2027-03-02", [{ name: "Bajram-namaz", when: "9. mart u 06:50" }]],
    ["2027-03-09", [{ name: "Bajram-namaz", when: "9. mart u 06:50" }]],
    ["2027-03-10", []],
  ])("announces the Bajram prayer a week ahead (%s)", (today, expected) => {
    expect(shownPrayers(BAJRAM, today)).toEqual(expected);
  });
});
