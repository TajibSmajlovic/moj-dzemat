import { describe, expect, it } from "vitest";

import { PrayerTimesSchema } from "#app/features/prayer-times/prayer-times-schema";

function errorsOf(input: Record<string, string>): Record<string, string> {
  const result = PrayerTimesSchema.safeParse(input);

  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map(({ path, message }) => [path.join("."), message]));
}

describe("PrayerTimesSchema", () => {
  it("lets every prayer stay empty", () => {
    expect(PrayerTimesSchema.parse({})).toEqual({
      sabahMinute: null,
      dzumaWinterMinute: null,
      dzumaSummerMinute: null,
      teravijaMinute: null,
      teravijaFrom: null,
      teravijaUntil: null,
      bajramMinute: null,
      bajramOn: null,
    });
  });

  it("asks for the other half of a time that means nothing alone", () => {
    expect(errorsOf({ dzumaWinterMinute: "12:00" })).toEqual({
      dzumaSummerMinute: "Unesite i ljetno vrijeme džume.",
    });
    expect(errorsOf({ teravijaMinute: "19:30" })).toEqual({
      teravijaFrom: "Unesite dan prve teravije.",
      teravijaUntil: "Unesite dan zadnje teravije.",
    });
    expect(errorsOf({ bajramOn: "2027-03-09" })).toEqual({
      bajramMinute: "Unesite vrijeme bajram-namaza.",
    });
  });

  it("rejects a last teravija before the first and a time that does not exist", () => {
    const teravija = { teravijaMinute: "19:30", teravijaFrom: "2027-02-07" };

    expect(errorsOf({ ...teravija, teravijaUntil: "2027-02-06" })).toEqual({
      teravijaUntil: "Zadnja teravija ne može biti prije prve.",
    });
    expect(errorsOf({ sabahMinute: "25:00" })).toEqual({
      sabahMinute: "Unesite ispravno vrijeme (format: SS:MM).",
    });
  });
});
