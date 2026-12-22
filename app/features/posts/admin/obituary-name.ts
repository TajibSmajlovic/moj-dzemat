/**
   Reads the deceased's name from the OCR text of a printed obituary
   (smrtovnica) and formats it the way editors title obituary posts:
   `Prezime (Ime oca) [hadži] Ime [- Nadimak] [rođ. Djevojačko]`.

   Posters announce the name on the line after "DA JE NAŠ DRAGI" or
   "DA JE NAŠA DRAGA". The parser keys on that phrase rather than on pixel
   positions, and tolerates the OCR noise seen on real posters: stray `|`
   characters, a space inside the parentheses, and a maiden name that
   lands on a later line.
 */

export type ObituaryName = {
  surname: string;
  fatherName: string;
  hadzi: boolean;
  givenName: string;
  nickname: string | null;
  maidenName: string | null;
};

export const OBITUARY_TITLE_START = "Rahmetli ";

const ANCHOR_RE = /\bNA[ŠS]A?\s+DRAG[AI]?\b/iu;
const DEATH_LINE_RE = /PRESELI/iu;
const MAIDEN_RE = /\bro[đd]\.?\s*(\p{L}[\p{L}-]+)/u;
const NOISE_RE = /[|\\_§©®°•*~«»]/gu;
const WORD_RE = /^\p{L}[\p{L}-]*\p{L}$/u;
const HADZI_RE = /^had[žz]i(?:ja)?$/iu;
const MAIDEN_LOOKAHEAD_LINES = 3;

export function readObituaryName(ocrText: string): ObituaryName | null {
  const lines = ocrText
    .split(/\r?\n/u)
    .map((line) => line.replaceAll(NOISE_RE, " ").replaceAll(/\s+/gu, " ").trim())
    .filter((line) => line.length > 0);

  const anchorIndex = lines.findIndex((line) => ANCHOR_RE.test(line));
  const anchorLine = lines[anchorIndex];

  if (anchorLine === undefined) return null;

  // The name usually has its own line; a poster may also print it right after the phrase.
  const sameLine = anchorLine.split(ANCHOR_RE)[1]?.trim() ?? "";
  const nameLineIndex = sameLine.includes("(") ? anchorIndex : anchorIndex + 1;
  const nameLine = nameLineIndex === anchorIndex ? sameLine : lines[nameLineIndex];

  if (!nameLine) return null;

  const maidenName = findMaidenName(lines, nameLineIndex);
  const name = parseNameLine(nameLine.replace(MAIDEN_RE, "").trim());

  return name ? { ...name, maidenName } : null;
}

export function obituaryTitle(name: ObituaryName): string {
  return OBITUARY_TITLE_START + formatObituaryName(name);
}

export function obituaryImageDescription(name: ObituaryName): string {
  return `Smrtovnica – rahmetli ${formatObituaryName(name)}`;
}

function formatObituaryName(name: ObituaryName): string {
  return [
    name.surname,
    `(${name.fatherName})`,
    name.hadzi ? "hadži" : null,
    name.givenName,
    name.nickname ? `- ${name.nickname}` : null,
    name.maidenName ? `rođ. ${name.maidenName}` : null,
  ]
    .filter((part) => part !== null)
    .join(" ");
}

function findMaidenName(lines: string[], nameLineIndex: number): string | null {
  for (let offset = 0; offset <= MAIDEN_LOOKAHEAD_LINES; offset += 1) {
    const line = lines[nameLineIndex + offset];

    if (line === undefined || (offset > 0 && DEATH_LINE_RE.test(line))) break;

    const match = MAIDEN_RE.exec(line);

    if (match?.[1]) return toNameCase(match[1]);
  }

  return null;
}

/**
   Parses "SURNAME (Father) [hadži] GIVEN [- Nickname]". Every poster seen
   prints the father's name in parentheses, so a line without them is
   treated as unreadable rather than guessed. The surname is the last word
   before the parentheses, which skips OCR crumbs printed ahead of it.
 */
function parseNameLine(line: string): Omit<ObituaryName, "maidenName"> | null {
  const parenthesis = /\(([^()]*)\)/u.exec(line);

  if (!parenthesis) return null;

  const surname = nameWords(line.slice(0, parenthesis.index)).at(-1);
  const fatherName = nameWords(parenthesis[1] ?? "").join(" ");
  const rest = nameWords(line.slice(parenthesis.index + parenthesis[0].length));
  const hadzi = rest[0] !== undefined && HADZI_RE.test(rest[0]);
  const [givenName, dash, nickname] = hadzi ? rest.slice(1) : rest;

  if (!surname || !fatherName || !givenName || givenName === "-") return null;

  return {
    surname: toNameCase(surname),
    fatherName: toNameCase(fatherName),
    hadzi,
    givenName: toNameCase(givenName),
    nickname: dash === "-" && nickname ? toNameCase(nickname) : null,
  };
}

/**
   Name-like words plus a standalone nickname dash ("MUSTAFA - Mujo"). Drops
   OCR crumbs such as "o" or "."; keeps hyphenated names ("BEGIĆ-HADŽIĆ").
 */
function nameWords(text: string): string[] {
  return text
    .replaceAll(/\s+-\s*|\s*-\s+/gu, " - ")
    .split(" ")
    .map((word) => (word === "-" ? word : word.replaceAll(/^[^\p{L}]+|[^\p{L}]+$/gu, "")))
    .filter((word) => word === "-" || WORD_RE.test(word));
}

/** Turns ALL-CAPS poster words into names ("BEGIĆ-HADŽIĆ" → "Begić-Hadžić"); keeps mixed case. */
function toNameCase(text: string): string {
  if (text !== text.toLocaleUpperCase("bs-BA")) return text;

  return text
    .toLocaleLowerCase("bs-BA")
    .replaceAll(
      /(^|[\s-])(\p{L})/gu,
      (_match, separator: string, letter: string) => separator + letter.toLocaleUpperCase("bs-BA"),
    );
}
