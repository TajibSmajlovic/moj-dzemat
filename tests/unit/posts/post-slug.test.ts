import { describe, expect, it } from "vitest";

import { slugFromTitle } from "#app/features/posts/post-slug";

describe("slugFromTitle", () => {
  it("drops the father's name in parentheses and keeps the maiden name", () => {
    expect(slugFromTitle("Rahmetli Kadrić (Murat) Haris")).toBe("rahmetli-kadric-haris");
    expect(slugFromTitle("Rahmetli Hodžić (Ibro) hadži Fata rođ. Mujić")).toBe(
      "rahmetli-hodzic-hadzi-fata-rod-mujic",
    );
    expect(slugFromTitle("Rahmetli Međedović (Salih) Đula")).toBe("rahmetli-medjedovic-djula");
  });
});
