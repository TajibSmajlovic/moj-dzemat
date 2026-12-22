import { describe, expect, it } from "vitest";

import { telHref } from "#app/lib/phone";

describe("telHref", () => {
  it.each([
    ["061 / 123-456", "tel:061123456"],
    ["+387 61 123 456", "tel:+38761123456"],
    ["+387 (0)61 123 456", "tel:+38761123456"],
    ["00387 (0)61 123 456", "tel:0038761123456"],
    ["(061) 123 456", "tel:061123456"],
  ])("dials %s as %s", (phone, link) => {
    expect(telHref(phone)).toBe(link);
  });
});
