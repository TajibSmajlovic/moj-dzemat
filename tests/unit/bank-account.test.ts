import { describe, expect, it } from "vitest";

import {
  isValidBankAccount,
  mentionsBankAccount,
  toDomesticAccount,
  toIban,
} from "#app/lib/bank-account";

describe("bank accounts", () => {
  it("accepts a domestic account only with correct control digits", () => {
    expect(isValidBankAccount("1290079401028494")).toBe(true);
    // One mistyped digit and two swapped digits, the usual ways to get it wrong.
    expect(isValidBankAccount("1290079401028495")).toBe(false);
    expect(isValidBankAccount("1290079401024894")).toBe(false);
  });

  it("accepts foreign IBANs and refuses a shortened Bosnian one", () => {
    expect(isValidBankAccount("DE89370400440532013000")).toBe(true);
    expect(isValidBankAccount("BA3912900794010284")).toBe(false);
  });

  it("converts between the domestic number and its IBAN", () => {
    expect(toIban("1290079401028494")).toBe("BA391290079401028494");
    expect(toDomesticAccount("BA391290079401028494")).toBe("1290079401028494");
    expect(toDomesticAccount("DE89370400440532013000")).toBe("DE89370400440532013000");
  });

  it("finds an account typed into text", () => {
    expect(mentionsBankAccount("Broj računa: 129-007-94010284-94, hvala.")).toBe(true);
    expect(mentionsBankAccount("IBAN BA39 1290 0794 0102 8494")).toBe(true);
    expect(mentionsBankAccount("Zovite 061 123 456 do 20.05.2027. u 18:30.")).toBe(false);
  });
});
