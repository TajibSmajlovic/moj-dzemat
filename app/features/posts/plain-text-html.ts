const PARAGRAPH_SPLIT_RE = /\n{2,}/;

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
