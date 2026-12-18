import { slugify } from "#app/lib/slugify";

export const SLUG_SOURCES = ["title", "manual"] as const;

/** `title`: the slug follows the title until the editor types their own (`manual`). */
export type SlugSource = (typeof SLUG_SOURCES)[number];

export const MAX_SLUG_LENGTH = 80;

const PARENTHESIZED_RE = /\([^()]*\)/gu;
const MAIDEN_NAME_ABBREVIATION_RE = /\brođ\./giu;

/**
   One rule for every post type: drop text in parentheses, then slugify.
   "Rahmetli Kadrić (Murat) Haris" → "rahmetli-kadric-haris".
   The maiden-name abbreviation "rođ." stays "rod", as editors already write it.
 */
export function slugFromTitle(title: string): string {
  const text = title
    .replaceAll(PARENTHESIZED_RE, " ")
    .replaceAll(MAIDEN_NAME_ABBREVIATION_RE, "rod");

  return slugify(text, { maxLength: MAX_SLUG_LENGTH });
}

/** The next slug to try when `base` is taken: `base-2`, `base-3`, … within the length limit. */
export function suffixedSlug(base: string, attempt: number): string {
  const suffix = `-${attempt}`;

  return `${slugify(base, { maxLength: MAX_SLUG_LENGTH - suffix.length })}${suffix}`;
}
