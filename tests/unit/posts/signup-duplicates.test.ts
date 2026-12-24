import { describe, expect, it } from "vitest";

import { possibleDuplicates } from "#app/features/posts/admin/signup-duplicates";

function duplicatesAmong(...names: string[]): Set<string> {
  return possibleDuplicates(names.map((name) => ({ id: name, name })));
}

describe("possible duplicates", () => {
  it("compares names without letter case, diacritics or word order", () => {
    expect(duplicatesAmong("Đulaga Čengić", "cengic djulaga", "Đulaga Ćengo")).toEqual(
      new Set(["Đulaga Čengić", "cengic djulaga"]),
    );
  });

  it("tells apart names written in another script", () => {
    expect(duplicatesAmong("Амар", "Емина", "амар")).toEqual(new Set(["Амар", "амар"]));
  });
});
