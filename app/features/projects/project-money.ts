/**
   Project amounts are whole feninzi (1 KM = 100). Text is built by hand
   because `bs-BA` number formatting differs between Node and browsers.
 */

/** Fixed by the Law on the Central Bank of Bosnia and Herzegovina, article 32. */
const KM_PER_EUR = 1.95583;

/** Close to the largest number a Prisma `Int` holds. */
export const MAX_AMOUNT = 2_000_000_000;

const AMOUNT_RE = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/;

/**
   Reads "12500", "12.500" and "12.500,50". Forms that could mean two
   different amounts, such as "12.5", are refused.
 */
export function parseKm(input: string): number | null {
  const match = AMOUNT_RE.exec(input.replace(/\s*KM$/i, "").replaceAll(/\s/g, ""));

  if (!match?.[1]) return null;

  const whole = Number(match[1].replaceAll(".", ""));
  const feninzi = Number((match[2] ?? "").padEnd(2, "0"));
  const amount = whole * 100 + feninzi;

  return Number.isSafeInteger(amount) ? amount : null;
}

function groupThousands(value: number): string {
  return String(value).replaceAll(/\B(?=(\d{3})+$)/g, ".");
}

/** "12.500" or "12.500,50", as an editor would type it. */
export function formatAmount(amount: number): string {
  const absolute = Math.abs(amount);
  const feninzi = absolute % 100;
  const whole = groupThousands(Math.floor(absolute / 100));
  const sign = amount < 0 ? "−" : "";

  return `${sign}${whole}${feninzi === 0 ? "" : `,${String(feninzi).padStart(2, "0")}`}`;
}

export function formatKm(amount: number): string {
  return `${formatAmount(amount)} KM`;
}

/** "+500 KM", "−500 KM", or "0 KM". */
export function formatKmDifference(difference: number): string {
  return `${difference > 0 ? "+" : ""}${formatKm(difference)}`;
}

export function formatApproximateEur(amount: number): string {
  return `≈ ${groupThousands(Math.round(amount / 100 / KM_PER_EUR))} EUR`;
}

/** Rounded down, so 99.6% never reads as a reached goal. */
function wholePercent(raised: number, goal: number): number {
  return Math.floor((raised * 100) / goal);
}

export type GoalProgress = { label: string; barPercent: number; reached: boolean };

export function goalProgress(raised: number, goal: number): GoalProgress {
  const percent = wholePercent(raised, goal);

  return {
    label: percent === 0 && raised > 0 ? "manje od 1%" : `${groupThousands(percent)}%`,
    barPercent: Math.min(percent, 100),
    reached: raised >= goal,
  };
}
