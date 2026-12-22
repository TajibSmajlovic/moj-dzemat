import { describe, expect, it } from "vitest";

import {
  AboutSchema,
  bankSchema,
  contactSchema,
  LocationSchema,
  ReachSchema,
} from "#app/features/contact/contact-schema";

const SAVED = "BA391290079401028494";

function errorsOf(schema: ReturnType<typeof bankSchema | typeof contactSchema>, input: unknown) {
  const result = schema.safeParse(input);

  return result.success ? [] : result.error.issues.map(({ path }) => path.join("."));
}

describe("contactSchema", () => {
  const contact = contactSchema({ phoneRequired: false });

  it("trims what was typed and stores an empty field as missing", () => {
    expect(
      contact.parse({
        role: " Imam ",
        name: " Primjer Osoba ",
        phone: "+387 61 000 000",
        email: "",
        note: " ",
        onContactPage: "on",
      }),
    ).toEqual({
      role: "Imam",
      name: "Primjer Osoba",
      phone: "+387 61 000 000",
      email: null,
      note: null,
      onContactPage: true,
    });
  });

  it("accepts the members of the board without a number, but not a role alone", () => {
    expect(errorsOf(contact, { role: "Odbor džemata", note: "- Prvi\n- Drugi" })).toEqual([]);
    expect(errorsOf(contact, { role: "Odbor džemata" })).toEqual(["phone"]);
  });

  it("needs a number for a guide", () => {
    const callable = contactSchema({ phoneRequired: true });

    expect(errorsOf(callable, { role: "Imam", email: "imam@example.com" })).toEqual(["phone"]);
    expect(errorsOf(callable, { role: "Imam", phone: "+387 61 000 000" })).toEqual([]);
  });

  it("rejects a missing role, a wrong number and a wrong address", () => {
    expect(errorsOf(contact, { role: " ", phone: "telefon", email: "nije-email" })).toEqual([
      "role",
      "phone",
      "email",
    ]);
  });
});

describe("the other parts of the contact page", () => {
  it("can be emptied and hidden", () => {
    expect(AboutSchema.parse({ aboutText: " " })).toEqual({ showAbout: false, aboutText: null });
    expect(ReachSchema.parse({ contactEmail: "", officeHours: "" })).toEqual({
      showContact: false,
      contactEmail: null,
      officeHours: null,
    });
    expect(LocationSchema.parse({})).toEqual({ showLocation: false });
    expect(bankSchema(null).parse({})).toEqual({
      showBank: false,
      bankAccount: null,
      bankBeneficiary: null,
      bankName: null,
      bankSwift: null,
      bankNote: null,
    });
  });
});

describe("bankSchema", () => {
  const bank = bankSchema(null);

  it.each([
    ["ba39 1290 0794 0102 8494", "BA391290079401028494"],
    ["101-132-00534235-95", "1011320053423595"],
  ])("stores the account %s as %s", (typed, stored) => {
    expect(
      bank.parse({ bankAccount: typed, bankBeneficiary: "Džemat Test", bankSwift: "testba22" }),
    ).toMatchObject({ bankAccount: stored, bankSwift: "TESTBA22" });
  });

  it("rejects an account and a SWIFT code that cannot exist", () => {
    const beneficiary = { bankBeneficiary: "Džemat Test" };

    expect(errorsOf(bank, { ...beneficiary, bankAccount: "1" })).toEqual(["bankAccount"]);
    expect(errorsOf(bank, { ...beneficiary, bankAccount: "BA391290079401028495" })).toEqual([
      "bankAccount",
    ]);
    expect(errorsOf(bank, { ...beneficiary, bankAccount: SAVED, bankSwift: "12345678" })).toEqual([
      "bankSwift",
    ]);
  });

  it("requires a beneficiary with an account and an account with supporting details", () => {
    expect(errorsOf(bank, { bankAccount: SAVED })).toEqual(["bankBeneficiary"]);
    expect(errorsOf(bank, { bankBeneficiary: "Džemat Test" })).toEqual(["bankAccount"]);
  });
});
