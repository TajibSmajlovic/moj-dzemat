import { describe, expect, it } from "vitest";

import { ImportantDateFormSchema } from "#app/features/important-dates/important-date-schema";

describe("ImportantDateFormSchema", () => {
  it("accepts a valid entry, trims the title, and keeps the description", () => {
    const result = ImportantDateFormSchema.parse({
      title: "  Bajram namaz  ",
      date: "2026-06-16",
      description: "  Klanja se u 06:00.  ",
    });

    expect(result).toEqual({
      title: "Bajram namaz",
      date: "2026-06-16",
      description: "Klanja se u 06:00.",
      recursYearly: false,
    });
  });

  it("maps the checked yearly recurrence field to true", () => {
    const result = ImportantDateFormSchema.parse({
      title: "Sjećanje na genocid u Srebrenici",
      date: "2024-07-11",
      recursYearly: "on",
    });

    expect(result.recursYearly).toBe(true);
  });

  it("maps an empty or whitespace-only description to null", () => {
    const date = { title: "Bajram namaz", date: "2026-06-16" };

    expect(ImportantDateFormSchema.parse(date).description).toBeNull();
    expect(
      ImportantDateFormSchema.parse({ ...date, description: " ".repeat(3) }).description,
    ).toBeNull();
  });

  it("rejects missing, too-short, and overly-long titles", () => {
    expect(ImportantDateFormSchema.safeParse({ date: "2026-06-16" }).success).toBe(false);
    expect(ImportantDateFormSchema.safeParse({ title: "ab", date: "2026-06-16" }).success).toBe(
      false,
    );
    expect(
      ImportantDateFormSchema.safeParse({ title: "x".repeat(121), date: "2026-06-16" }).success,
    ).toBe(false);
  });

  it("rejects a missing or invalid date", () => {
    expect(ImportantDateFormSchema.safeParse({ title: "Bajram namaz" }).success).toBe(false);
    expect(
      ImportantDateFormSchema.safeParse({ title: "Bajram namaz", date: "2026-02-30" }).success,
    ).toBe(false);
    expect(
      ImportantDateFormSchema.safeParse({ title: "Bajram namaz", date: "nije-datum" }).success,
    ).toBe(false);
  });

  it("rejects an overly-long description", () => {
    expect(
      ImportantDateFormSchema.safeParse({
        title: "Bajram namaz",
        date: "2026-06-16",
        description: "x".repeat(301),
      }).success,
    ).toBe(false);
  });

  it("rejects an unexpected yearly recurrence value", () => {
    expect(
      ImportantDateFormSchema.safeParse({
        title: "Bajram namaz",
        date: "2026-06-16",
        recursYearly: "true",
      }).success,
    ).toBe(false);
  });
});
