import { describe, expect, it } from "vitest";

import {
  formatApproximateEur,
  formatKm,
  formatKmDifference,
  goalProgress,
  parseKm,
} from "#app/features/projects/project-money";

describe("parseKm", () => {
  it.each([
    ["12500", 1_250_000],
    ["12.500", 1_250_000],
    ["12.500,50", 1_250_050],
    ["1.234.567,8", 123_456_780],
    ["12 500 KM", 1_250_000],
    ["0", 0],
  ])("reads %s", (input, amount) => {
    expect(parseKm(input)).toBe(amount);
  });

  it.each(["12.5", "12,500", "1.2500", "-100", "dvije hiljade", ""])("refuses %s", (input) => {
    expect(parseKm(input)).toBeNull();
  });
});

describe("amount text", () => {
  it("groups thousands and shows feninge only when there are any", () => {
    expect(formatKm(1_250_000)).toBe("12.500 KM");
    expect(formatKm(1_250_005)).toBe("12.500,05 KM");
    expect(formatKm(99_900)).toBe("999 KM");
  });

  it("marks the direction of a change", () => {
    expect(formatKmDifference(50_000)).toBe("+500 KM");
    expect(formatKmDifference(-50_050)).toBe("−500,50 KM");
    expect(formatKmDifference(0)).toBe("0 KM");
  });

  it("converts at the fixed rate", () => {
    expect(formatApproximateEur(1_250_000)).toBe("≈ 6.391 EUR");
  });
});

describe("goalProgress", () => {
  it.each([
    [0, 1_000_000, "0%", 0, false],
    [4000, 1_000_000, "manje od 1%", 0, false],
    [996_000, 1_000_000, "99%", 99, false],
    [1_000_000, 1_000_000, "100%", 100, true],
    [1_050_000, 1_000_000, "105%", 100, true],
  ])("%i of %i", (raised, goal, label, barPercent, reached) => {
    expect(goalProgress(raised, goal)).toEqual({ label, barPercent, reached });
  });
});
