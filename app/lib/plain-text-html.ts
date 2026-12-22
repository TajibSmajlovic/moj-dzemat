const PARAGRAPH_SPLIT_RE = /\n{2,}/;
const RE_NBSP_ENTITY = /&(?:nbsp|#160|#x0*a0);/gi;
const NBSP = String.fromCodePoint(160);

export function normalizeNonBreakingSpaces(value: string): string {
  return value.replaceAll(RE_NBSP_ENTITY, " ").replaceAll(NBSP, " ");
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Blank lines separate paragraphs; single line breaks stay as `<br>`. */
export function plainTextToHtml(value: string): string {
  return value
    .split(PARAGRAPH_SPLIT_RE)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replaceAll("\n", "<br>")}</p>`)
    .join("");
}

/** Bodies stored before the rich editor are plain text; anything starting with a tag is HTML. */
export function bodyAsHtml(body: string): string {
  return body.trimStart().startsWith("<") ? body : plainTextToHtml(body);
}

/** True without text outside the tags, as in the rich editor's empty `<p></p>`. */
export function isBlankHtml(html: string): boolean {
  return !/(?:^|>)[^<>]*[^<>\s]/.test(normalizeNonBreakingSpaces(html));
}

const OPENING_RE = /^(?:<h[23](?:\s[^>]*)?>[^]*?<\/h[23]>\s*)?<p(?:\s[^>]*)?>[^]*?<\/p>/;

/** A shorter rest takes less room than it saves. */
const MIN_REST_CHARS = 200;

/**
   Splits long rich text after its first paragraph. Short text, and text
   that opens with a list or a quote, stays whole.
 */
export function splitOpening(html: string): { opening: string; rest: string | null } {
  const opening = OPENING_RE.exec(html)?.[0];

  if (!opening) return { opening: html, rest: null };

  const rest = html.slice(opening.length).trim();
  const restChars = rest.replaceAll(/<[^>]*>/g, "").length;

  return restChars < MIN_REST_CHARS ? { opening: html, rest: null } : { opening, rest };
}
