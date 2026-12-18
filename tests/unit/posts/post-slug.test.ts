import { describe, expect, it } from "vitest";

import { slugFromTitle, suffixedSlug } from "#app/features/posts/post-slug";

describe("slugFromTitle", () => {
  it("drops the father's name in parentheses and keeps the maiden name", () => {
    expect(slugFromTitle("Rahmetli Kadrić (Murat) Haris")).toBe("rahmetli-kadric-haris");
    expect(slugFromTitle("Rahmetli Hodžić (Ibro) hadži Fata rođ. Mujić")).toBe(
      "rahmetli-hodzic-hadzi-fata-rod-mujic",
    );
    expect(slugFromTitle("Rahmetli Međedović (Salih) Đula")).toBe("rahmetli-medjedovic-djula");
  });
});

describe("suffixedSlug", () => {
  it("shortens the base at a word boundary so the number fits in 80 characters", () => {
    const base = `${"rijec-".repeat(13)}kraj`;

    expect(base).toHaveLength(82);
    expect(suffixedSlug(base, 12)).toBe(`${"rijec-".repeat(12)}rijec-12`);
    expect(suffixedSlug("hutba-petak", 2)).toBe("hutba-petak-2");
  });
});
