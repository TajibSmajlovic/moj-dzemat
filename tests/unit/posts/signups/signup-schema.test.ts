import { describe, expect, it } from "vitest";

import { SignupSchema } from "#app/features/posts/signups/signup-schema";

/** The form shows the first message of a field. */
function firstErrorOf(input: Record<string, string>) {
  return SignupSchema.safeParse(input).error?.issues[0]?.message;
}

describe("SignupSchema", () => {
  it("reads a sign-up and tidies the spaces in the name", () => {
    expect(SignupSchema.parse({ name: "  Ahmed   Hodžić ", people: " 4 " })).toEqual({
      name: "Ahmed Hodžić",
      people: 4,
      nameDisplay: "hidden",
    });
  });

  it.each([
    [{}, "hidden"],
    // Without JavaScript the browser also sends the choice under the unchecked box.
    [{ listedAs: "full" }, "hidden"],
    [{ onPublicList: "on" }, "initials"],
    [{ onPublicList: "on", listedAs: "full" }, "full"],
  ])("reads the choice for the public list %j as %s", (choice, nameDisplay) => {
    expect(SignupSchema.parse({ name: "Ahmed", people: "1", ...choice })).toMatchObject({
      nameDisplay,
    });
  });

  it.each([
    ["an empty name", { name: " ", people: "1" }, "Upišite ime i prezime."],
    ["a name without letters", { name: "123", people: "1" }, "Upišite ime i prezime."],
    ["no number", { name: "Ahmed", people: "" }, "Upišite broj osoba."],
    ["a word instead of a number", { name: "Ahmed", people: "tri" }, "Upišite broj osoba."],
    ["a fraction", { name: "Ahmed", people: "2.5" }, "Upišite broj osoba."],
    ["nobody", { name: "Ahmed", people: "0" }, "Broj mora biti najmanje 1."],
    ["a mistyped crowd", { name: "Ahmed", people: "4000" }, "Najviše 500 osoba."],
    [
      "an unknown way to show the name",
      { name: "Ahmed", people: "1", onPublicList: "on", listedAs: "all" },
      "Odaberite prikaz imena.",
    ],
  ])("refuses %s", (_case, input, message) => {
    expect(firstErrorOf(input)).toBe(message);
  });
});
