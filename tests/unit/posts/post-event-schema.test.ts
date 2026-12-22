import { describe, expect, it } from "vitest";

import { PostEventSchema } from "#app/features/posts/post-event-schema";

const CLOCK = { day: "2027-01-02", time: "clock", start: "09:00", end: "13:00" };

function issues(input: Record<string, unknown>) {
  const result = PostEventSchema.safeParse(input);

  return result.error?.issues.map(({ path, message }) => [path.join("."), message]);
}

describe("PostEventSchema", () => {
  it("reads a clock time with an end", () => {
    expect(PostEventSchema.parse({ ...CLOCK, id: "event-1", location: "  Mekteb " })).toEqual({
      id: "event-1",
      day: "2027-01-02",
      time: { kind: "clock", start: 540, end: 780 },
      location: "Mekteb",
      reminder: null,
    });
  });

  it("ignores clock values left behind after the editor chose a prayer", () => {
    expect(PostEventSchema.parse({ ...CLOCK, time: "jacija" })).toEqual({
      id: null,
      day: "2027-01-02",
      time: { kind: "prayer", prayer: "jacija" },
      location: null,
      reminder: null,
    });
  });

  it("asks for a start only when a clock time is chosen", () => {
    expect(issues({ day: "2027-01-02", time: "clock" })).toEqual([
      ["start", "Unesite vrijeme početka."],
    ]);
    expect(PostEventSchema.parse({ day: "2027-01-02", time: "unstated" }).time).toEqual({
      kind: "unstated",
    });
  });

  it("refuses an end that is not after the start", () => {
    expect(issues({ ...CLOCK, end: "09:00" })?.[0]?.[0]).toBe("end");
    expect(issues({ ...CLOCK, end: "09:01" })).toBeUndefined();
  });

  it("refuses a day and a clock time that do not exist", () => {
    expect(issues({ ...CLOCK, day: "2027-02-29" })?.[0]?.[0]).toBe("day");
    expect(issues({ ...CLOCK, start: "24:00" })?.[0]?.[0]).toBe("start");
  });
});
