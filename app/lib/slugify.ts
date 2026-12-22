const DIACRITIC_RE = /[\u{300}-\u{36F}]/gu;
const NON_SLUG_RE = /[^a-z0-9]+/g;
const EDGE_DASH_RE = /^-+|-+$/g;

export const MAX_SLUG_LENGTH = 80;

/**
   Lowercase-ascii slug. Strips combining accents and spells Bosnian "đ"
   as "dj", so "džemat" → "dzemat" and "Međedović" → "medjedovic". A slug
   longer than `maxLength` is cut at the last word boundary that fits, so
   it never ends in a dash or half a word (unless one word is too long).
 */
export function slugify(input: string, { maxLength = MAX_SLUG_LENGTH } = {}): string {
  const slug = input
    .replaceAll("đ", "dj")
    .replaceAll("Đ", "Dj")
    .normalize("NFKD")
    .replaceAll(DIACRITIC_RE, "")
    .toLowerCase()
    .replaceAll(NON_SLUG_RE, "-")
    .replaceAll(EDGE_DASH_RE, "");

  if (slug.length <= maxLength) return slug;

  const cut = slug.slice(0, maxLength + 1);
  const lastDash = cut.lastIndexOf("-");

  return (lastDash > 0 ? cut.slice(0, lastDash) : slug.slice(0, maxLength)).replaceAll(
    EDGE_DASH_RE,
    "",
  );
}

function suffixedSlug(base: string, attempt: number): string {
  const suffix = `-${attempt}`;

  return `${slugify(base, { maxLength: MAX_SLUG_LENGTH - suffix.length })}${suffix}`;
}

/** `base`, or the first free `base-2`, `base-3`, … within the length limit. */
export async function freeSlug(
  base: string,
  isTaken: (slug: string) => Promise<boolean>,
): Promise<string> {
  let slug = base;

  for (let attempt = 2; await isTaken(slug); attempt += 1) slug = suffixedSlug(base, attempt);

  return slug;
}
