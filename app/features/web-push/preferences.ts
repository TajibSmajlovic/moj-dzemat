import { href } from "react-router";

import { z } from "zod";

/** What a visitor can choose to hear about, in the order it is offered. */
export const categories = ["obituaries", "news", "reminders", "announcements"] as const;
export type Category = (typeof categories)[number];
export type Preferences = Record<Category, boolean>;

export const preferenceSchema = z
  .strictObject({
    obituaries: z.boolean(),
    news: z.boolean(),
    reminders: z.boolean(),
    announcements: z.boolean(),
  } satisfies Record<Category, z.ZodBoolean>)
  .refine((value) => categories.some((key) => value[key]));

export const defaultPreferences: Preferences = {
  obituaries: true,
  news: true,
  reminders: false,
  announcements: false,
};

export const CATEGORY_TEXT: Record<Category, { label: string; description: string }> = {
  obituaries: { label: "Smrtovnice", description: "Čim se objave" },
  news: {
    label: "Novosti iz džemata",
    description: "Događaji, obavijesti, projekti, hutbe, sergije i priče",
  },
  reminders: { label: "Podsjetnici na događaje", description: "Dan ranije ili isto jutro" },
  announcements: { label: "Hitne poruke", description: "Npr. nema vode u džamiji" },
};

const CHOICE_PARAM = "izbor";
const CHOICE_VALUE: Record<Category, string> = {
  obituaries: "smrtovnice",
  news: "novosti",
  reminders: "podsjetnici",
  announcements: "hitno",
};

/** The settings page, with `category` already ticked when an offer names one. */
export function notificationSettingsHref(category?: Category): string {
  const pathname = href("/obavijesti");

  return category ? `${pathname}?${CHOICE_PARAM}=${CHOICE_VALUE[category]}` : pathname;
}

export function requestedCategory(searchParams: URLSearchParams): Category | null {
  const value = searchParams.get(CHOICE_PARAM);

  return categories.find((key) => CHOICE_VALUE[key] === value) ?? null;
}
