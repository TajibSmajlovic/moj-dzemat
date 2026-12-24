import { z } from "zod";

import { LISTED_AS } from "#app/features/posts/signups/signup";
import { checkbox, requiredString } from "#app/lib/form-schema";

export const SIGNUP_NAME_MAX = 80;

/** An editor can enter a whole group, such as another džemat's bus. */
const PEOPLE_MAX = 500;

const PEOPLE_MESSAGE = "Upišite broj osoba.";

/** A whole number of at least one, from a text input. */
export const headCount = requiredString(PEOPLE_MESSAGE)
  .regex(/^\d{1,4}$/, PEOPLE_MESSAGE)
  .transform(Number)
  .refine((count) => count >= 1, "Broj mora biti najmanje 1.");

/**
   The sign-up as a visitor or an editor submits it. How many people a visitor
   may bring depends on the places left, and the public list on the event, so
   the save decides both.
 */
export const SignupSchema = z
  .object({
    name: requiredString("Upišite ime i prezime.")
      .max(SIGNUP_NAME_MAX, `Ime može imati najviše ${SIGNUP_NAME_MAX} znakova.`)
      .regex(/\p{L}/u, "Upišite ime i prezime.")
      .transform((name) => name.normalize("NFC").replaceAll(/\s+/g, " ")),
    people: headCount.refine((count) => count <= PEOPLE_MAX, `Najviše ${PEOPLE_MAX} osoba.`),
    onPublicList: checkbox,
    listedAs: z.enum(LISTED_AS, { error: "Odaberite prikaz imena." }).default("initials"),
  })
  .transform(({ onPublicList, listedAs, ...signup }) => ({
    ...signup,
    nameDisplay: onPublicList ? listedAs : ("hidden" as const),
  }));

export type SignupInput = z.input<typeof SignupSchema>;
export type SubmittedSignup = z.output<typeof SignupSchema>;

/** What the form starts with for a saved sign-up. */
export function toSignupInput({
  name,
  people,
  nameDisplay,
}: Pick<SubmittedSignup, "name" | "people" | "nameDisplay">): SignupInput {
  return {
    name,
    people: String(people),
    onPublicList: nameDisplay === "hidden" ? undefined : "on",
    listedAs: nameDisplay === "full" ? "full" : "initials",
  };
}
