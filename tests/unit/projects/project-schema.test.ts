import { parseWithZod } from "@conform-to/zod/v4";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import {
  contributionsSchema,
  fundingSchema,
  projectBasicsSchema,
  ProjectPhaseSchema,
} from "#app/features/projects/project-schema";

function errorPaths(result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) {
  return result.error?.issues.map((issue) => issue.path.join(".")) ?? [];
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-03-10T10:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("projectBasicsSchema", () => {
  const draft = { name: "Izgradnja divanhane", body: "<p></p>" };

  it("lets a draft wait for its texts and asks for them before publishing", () => {
    expect(projectBasicsSchema({ complete: false }).safeParse(draft).success).toBe(true);
    expect(errorPaths(projectBasicsSchema({ complete: true }).safeParse(draft))).toEqual([
      "summary",
      "body",
    ]);
  });

  it("names everything that is missing at once, also without a name", () => {
    const form = new FormData();

    form.set("name", "");

    const submission = parseWithZod(form, { schema: projectBasicsSchema({ complete: true }) });

    expect(submission.reply().error).toEqual({
      name: ["Naziv je obavezan."],
      summary: ["Kratak opis je obavezan za objavljivanje."],
      body: ["Opis projekta je obavezan za objavljivanje."],
    });
  });

  it("refuses a planned end before the start", () => {
    const result = projectBasicsSchema({ complete: false }).safeParse({
      ...draft,
      startsOn: "2027-05-01",
      plannedEndOn: "2027-04-01",
    });

    expect(errorPaths(result)).toEqual(["plannedEndOn"]);
  });
});

describe("ProjectPhaseSchema", () => {
  it("allows a future date only until the phase is completed", () => {
    const phase = { name: "Krov", endsOn: "2027-06-01" };

    expect(ProjectPhaseSchema.safeParse({ ...phase, status: "active" }).success).toBe(true);
    expect(errorPaths(ProjectPhaseSchema.safeParse({ ...phase, status: "completed" }))).toEqual([
      "endsOn",
    ]);
  });
});

describe("fundingSchema", () => {
  const schema = fundingSchema(1_000_000);

  function errorMessages(input: Record<string, string>) {
    const { error } = schema.safeParse(input);

    return error ? z.flattenError(error).fieldErrors : {};
  }

  it("reads a confirmed total with its date", () => {
    expect(schema.parse({ raised: "12.500", asOf: "2027-03-10", goal: "50.000" })).toEqual({
      raised: 1_250_000,
      asOf: new Date("2027-03-10T00:00:00Z"),
      goal: 5_000_000,
    });
  });

  it("needs a date that is not in the future", () => {
    expect(errorPaths(schema.safeParse({ raised: "12.500" }))).toEqual(["asOf"]);
    expect(errorPaths(schema.safeParse({ raised: "12.500", asOf: "2027-03-11" }))).toEqual([
      "asOf",
    ]);
  });

  it("names the missing day also beside a goal that is not an amount", () => {
    expect(errorMessages({ raised: "12.500", goal: "puno" })).toEqual({
      asOf: ["Unesite dan na koji je iznos potvrđen."],
      goal: ["Unesite iznos u KM, npr. 12.500 ili 12.500,50."],
    });
  });

  it("asks for no confirmation while the total itself is not an amount", () => {
    expect(errorMessages({ raised: "-5", asOf: "2027-03-10" })).toEqual({
      raised: ["Unesite iznos u KM, npr. 12.500 ili 12.500,50."],
    });
  });

  it("refuses an amount above the highest one", () => {
    const amount = { raised: "12.500", asOf: "2027-03-10", goal: "99.999.999.999" };

    expect(errorMessages(amount).goal?.[0]).toMatch(/^Najveći iznos je/);
  });

  it("needs a confirmation to lower or remove the total", () => {
    const lower = { raised: "9.000", asOf: "2027-03-10" };

    expect(errorPaths(schema.safeParse(lower))).toEqual(["confirmDecrease"]);
    expect(errorPaths(schema.safeParse({ raised: "" }))).toEqual(["confirmDecrease"]);
    expect(schema.safeParse({ ...lower, confirmDecrease: "on" }).success).toBe(true);
  });
});

describe("contributionsSchema", () => {
  const form = {
    accountSource: "dedicated",
    domesticEnabled: "on",
    domesticRecipient: "Džemat Primjer",
    domesticAccount: "129-007-94010284-94",
  };

  it("asks for everything an enabled method needs", () => {
    const result = contributionsSchema(null).safeParse({
      ...form,
      domesticRecipient: "",
      foreignEnabled: "on",
      foreignIban: "1290079401028494",
    });

    expect(new Set(errorPaths(result))).toEqual(
      new Set([
        "domesticRecipient",
        "foreignBank",
        "foreignRecipient",
        "foreignRecipientAddress",
        "foreignSwift",
      ]),
    );
  });

  it("asks only for what the džemat's own account does not supply", () => {
    const result = contributionsSchema(null).safeParse({
      accountSource: "community",
      domesticEnabled: "on",
      foreignEnabled: "on",
    });

    expect(errorPaths(result)).toEqual(["foreignRecipientAddress"]);
  });

  it("stores the domestic number and the IBAN each method shows", () => {
    const result = contributionsSchema(null).parse({
      ...form,
      domesticAccount: "BA39 1290 0794 0102 8494",
      foreignIban: "1290079401028494",
    });

    expect(result.domesticAccount).toBe("1290079401028494");
    expect(result.foreignIban).toBe("BA391290079401028494");
  });

  it("needs a confirmation when the saved account changes", () => {
    const saved = contributionsSchema(null).parse(form);
    const changed = { ...form, domesticAccount: "1011320053423595" };

    expect(contributionsSchema(saved).safeParse(form).success).toBe(true);
    expect(errorPaths(contributionsSchema(saved).safeParse(changed))).toEqual([
      "confirmAccountChange",
    ]);
    expect(
      contributionsSchema(saved).safeParse({ ...changed, confirmAccountChange: "on" }).success,
    ).toBe(true);
  });
});
