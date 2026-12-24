import { describe, expect, it } from "vitest";

import { countLabel } from "#app/lib/plural";

describe("countLabel", () => {
  it.each([
    [0, "0 mjesta-mnogo"],
    [1, "1 mjesto"],
    [2, "2 mjesta-malo"],
    [4, "4 mjesta-malo"],
    [5, "5 mjesta-mnogo"],
    [11, "11 mjesta-mnogo"],
    [12, "12 mjesta-mnogo"],
    [14, "14 mjesta-mnogo"],
    [21, "21 mjesto"],
    [22, "22 mjesta-malo"],
    [111, "111 mjesta-mnogo"],
    [101, "101 mjesto"],
  ])("gives %i its Bosnian noun form", (count, expected) => {
    expect(countLabel(count, { one: "mjesto", few: "mjesta-malo", other: "mjesta-mnogo" })).toBe(
      expected,
    );
  });
});
