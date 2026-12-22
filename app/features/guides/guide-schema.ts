import { z } from "zod";

import { isFutureDay } from "#app/lib/date";
import { optionalDay, requiredString } from "#app/lib/form-schema";
import { isBlankHtml, normalizeNonBreakingSpaces } from "#app/lib/plain-text-html";

export const TITLE_MAX = 120;
export const SUMMARY_MAX = 200;
const BODY_MAX = 50_000;

const BLANK_MESSAGE = "Dopunite ili obrišite mjesta označena sa [Dopuniti: …] prije objave.";

/**
   Whether a text still lacks something, marked as "[Dopuniti: iznos naknade]".
   Tags are left out, because formatting can split the mark.
 */
function hasBlank(text: string): boolean {
  return /\[\s*dopuniti/i.test(normalizeNonBreakingSpaces(text).replaceAll(/<[^>]*>/g, ""));
}

/** `complete` is required for anything visitors can see. */
export function guideSchema({ complete }: { complete: boolean }) {
  const present = (value: unknown) => !complete || Boolean(value);
  const finished = (text: string) => !complete || !hasBlank(text);

  return z.object({
    title: requiredString("Naslov je obavezan.")
      .min(3, "Naslov mora imati najmanje 3 znaka.")
      .max(TITLE_MAX, `Naslov može imati najviše ${TITLE_MAX} znakova.`)
      .refine(finished, BLANK_MESSAGE),
    summary: z
      .string()
      .trim()
      .max(SUMMARY_MAX, `Kratak opis može imati najviše ${SUMMARY_MAX} znakova.`)
      .default("")
      .refine(present, "Kratak opis je obavezan za objavljivanje.")
      .refine(finished, BLANK_MESSAGE),
    body: z
      .string()
      .max(BODY_MAX, "Uputa može imati najviše 50.000 znakova.")
      .default("")
      .refine((html) => present(!isBlankHtml(html)), "Tekst upute je obavezan za objavljivanje.")
      .refine(finished, BLANK_MESSAGE),
    reviewedOn: optionalDay
      .refine((day) => !day || !isFutureDay(day), "Dan provjere ne može biti u budućnosti.")
      .refine(present, "Unesite dan kad je neko odgovoran potvrdio da je sve tačno."),
    /** Ids from the list of contacts. */
    contacts: z.array(z.string()).default([]),
  });
}

export type GuideInput = z.input<ReturnType<typeof guideSchema>>;
export type GuideValues = z.output<ReturnType<typeof guideSchema>>;
