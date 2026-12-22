import { describe, expect, it } from "vitest";

import { freeSlug, slugify } from "#app/lib/slugify";

describe("slugify", () => {
  it("lowercases and replaces whitespace with dashes", () => {
    expect(slugify("Hutba petak")).toBe("hutba-petak");
  });

  it("strips Bosnian diacritics", () => {
    expect(slugify("Čaršija šeher")).toBe("carsija-seher");
  });

  it("spells 'đ' and 'Đ' as 'dj'", () => {
    expect(slugify("Međedović Đakovica")).toBe("medjedovic-djakovica");
  });

  it("drops non-alphanumeric runs", () => {
    expect(slugify("Vijesti  -- 2026 / janurar!!!")).toBe("vijesti-2026-janurar");
  });

  it("trims leading/trailing dashes", () => {
    expect(slugify("--- hello ---")).toBe("hello");
  });

  it("caps length at 80 characters", () => {
    const longInput = "a".repeat(200);

    expect(slugify(longInput)).toHaveLength(80);
  });

  it("cuts a long slug at a word boundary without a trailing dash", () => {
    expect(slugify("Hutba - Čovjekov trud na Allahovom putu", { maxLength: 24 })).toBe(
      "hutba-covjekov-trud-na",
    );
    expect(slugify("jedan dva tri", { maxLength: 9 })).toBe("jedan-dva");
  });

  it("returns empty string when nothing survives", () => {
    expect(slugify("!!!")).toBe("");
  });
});

function takenOnly(...taken: string[]) {
  return (slug: string) => Promise.resolve(taken.includes(slug));
}

describe("freeSlug", () => {
  it("keeps a free slug and numbers a taken one", async () => {
    expect(await freeSlug("hutba-petak", takenOnly())).toBe("hutba-petak");
    expect(await freeSlug("hutba-petak", takenOnly("hutba-petak", "hutba-petak-2"))).toBe(
      "hutba-petak-3",
    );
  });

  it("shortens the base at a word boundary so the number fits in 80 characters", async () => {
    const base = `${"rijec-".repeat(13)}kr`;

    expect(base).toHaveLength(80);
    expect(await freeSlug(base, takenOnly(base))).toBe(`${"rijec-".repeat(12)}rijec-2`);
  });
});
