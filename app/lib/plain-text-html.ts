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

const BLANK_PARAGRAPH_RE = /<p(?:\s[^>]*)?>(?:\s|<br\s*\/?>)*<\/p>/g;
const OPENING_RE = /^(?:<h[23](?:\s[^>]*)?>[^]*?<\/h[23]>\s*)?<p(?:\s[^>]*)?>[^]*?<\/p>/;

/** A shorter rest takes less room than it saves. */
const MIN_REST_CHARS = 200;

/**
   Splits long rich text after its first paragraph. Short text, and text
   that opens with a list or a quote, stays whole. Lines the editor left
   blank are dropped, so an empty one never counts as the first paragraph.
 */
export function splitOpening(html: string): { opening: string; rest: string | null } {
  const text = html.replaceAll(BLANK_PARAGRAPH_RE, "");
  const opening = OPENING_RE.exec(text)?.[0];

  if (!opening) return { opening: text, rest: null };

  const rest = text.slice(opening.length).trim();
  const restChars = rest.replaceAll(/<[^>]*>/g, "").length;

  return restChars < MIN_REST_CHARS ? { opening: text, rest: null } : { opening, rest };
}
