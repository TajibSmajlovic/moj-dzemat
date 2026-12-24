import { invariant } from "#app/lib/invariant";
import { DAY_MS, MINUTE_MS } from "#app/lib/time";

/**
   Public post dates are shown in the site timezone with Bosnian month
   names spelled out manually. That keeps SSR and the browser identical
   (hydration-safe): `Intl` + `bs-BA` can differ between Node and Chrome,
   and the default system timezone can differ between server and user.
 */

const SITE_TIMEZONE = "Europe/Sarajevo";

const MONTHS_LONG_BS = [
  "januar",
  "februar",
  "mart",
  "april",
  "maj",
  "jun",
  "jul",
  "august",
  "septembar",
  "oktobar",
  "novembar",
  "decembar",
] as const;

type CalendarDay = { year: number; month: number; day: number };

/** Digits-only calendar and 24-hour clock in the site TZ; en-GB never differs across runtimes. */
const siteFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: SITE_TIMEZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** The local day and time in the site timezone; null for an invalid date. */
function siteDateTime(
  value: Date | string | number,
): (CalendarDay & { hour: number; minute: number }) | null {
  const instant = new Date(value);

  if (Number.isNaN(instant.getTime())) return null;

  const parts = siteFormatter.formatToParts(instant);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);

  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour"),
    minute: read("minute"),
  };
}

function longCalendarDate({ year, month, day }: CalendarDay): string {
  const monthName = MONTHS_LONG_BS[month - 1];

  return monthName ? `${day}. ${monthName} ${year}.` : "";
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toYmd({ year, month, day }: CalendarDay): string {
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
}

/** Minutes after midnight as a clock time: 545 -> "09:05". */
export function clockLabel(minute: number): string {
  return `${pad2(Math.floor(minute / 60))}:${pad2(minute % 60)}`;
}

export function formatDateLong(value: Date | string | number): string {
  const local = siteDateTime(value);

  return local ? longCalendarDate(local) : "";
}

export function formatDateShort(value: Date | string | number): string {
  const local = siteDateTime(value);

  return local ? `${pad2(local.day)}.${pad2(local.month)}.${local.year}` : "";
}

/**
   Long Bosnian date with 24-hour time, e.g. `30. april 2026. u 10:42`.
   Built from the same site-TZ parts machinery as `formatDateLong` so
   server and browser always produce identical output (`bs-BA` ICU data
   is incomplete in some browser builds and would otherwise render
   placeholders like `M04`).
 */
export function formatDateTimeLong(value: Date | string | number): string {
  const local = siteDateTime(value);

  return local ? `${longCalendarDate(local)} u ${pad2(local.hour)}:${pad2(local.minute)}` : "";
}

export function toIsoDate(value: Date | string | number): string {
  return new Date(value).toISOString();
}

// Short month + weekday labels for the date badge (e.g. "JUN", "PON").
// Derived from the existing long-month table so there is one source of truth.
const MONTHS_ABBR_BS = MONTHS_LONG_BS.map((m) => m.slice(0, 3).toUpperCase());
// Index 0 = Sunday, to match Date.prototype.getUTCDay().
const WEEKDAYS_LONG_BS = [
  "nedjelja",
  "ponedjeljak",
  "utorak",
  "srijeda",
  "četvrtak",
  "petak",
  "subota",
] as const;
const WEEKDAYS_ABBR_BS = WEEKDAYS_LONG_BS.map((day) => day.slice(0, 3).toUpperCase());

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

// Safely parse a "YYYY-MM-DD" string into numeric parts.
function parseYmd(value: string): CalendarDay | null {
  if (!YMD_RE.test(value)) return null;

  const [year = 0, month = 0, day = 0] = value.split("-").map(Number);

  // Round-trip through a UTC date to reject impossible days (e.g. Feb 30).
  return dateToYmd(Date.UTC(year, month - 1, day)) === value ? { year, month, day } : null;
}

function utcWeekday({ year, month, day }: CalendarDay): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

// Validates a real "YYYY-MM-DD" calendar day (rejects e.g. 2026-02-30).
export function isValidYmd(value: unknown): value is string {
  return typeof value === "string" && parseYmd(value) !== null;
}

// Today's calendar day in the site timezone, as "YYYY-MM-DD".
export function getTodayYmd(): string {
  return siteDayOf(new Date());
}

/** The calendar day of a moment in the site timezone, as "YYYY-MM-DD". */
export function siteDayOf(moment: Date): string {
  const local = siteDateTime(moment);

  return local ? toYmd(local) : "";
}

// "2026-06-16" -> "16. jun 2026." (matches formatDateLong output style).
export function formatYmdLong(ymd: string): string {
  const parts = parseYmd(ymd);

  return parts ? longCalendarDate(parts) : "";
}

// "2026-06-16" -> "utorak"
export function formatYmdWeekday(ymd: string): string {
  const parts = parseYmd(ymd);

  return (parts && WEEKDAYS_LONG_BS[utcWeekday(parts)]) ?? "";
}

// "2026-06-16" -> "utorak, 16. jun 2026."
export function formatYmdWithWeekday(ymd: string): string {
  const weekday = formatYmdWeekday(ymd);

  return weekday && `${weekday}, ${formatYmdLong(ymd)}`;
}

// "2026-06-16" -> "16. jun" for annual dates whose year is shown separately.
export function formatYmdDayMonth(ymd: string): string {
  const parts = parseYmd(ymd);

  if (!parts) return "";

  const monthName = MONTHS_LONG_BS[parts.month - 1];

  return monthName ? `${parts.day}. ${monthName}` : "";
}

// "2026-02-06" -> "6. februara", after a preposition: "do 6. februara".
export function formatYmdDayMonthGenitive(ymd: string): string {
  const dayMonth = formatYmdDayMonth(ymd);

  if (dayMonth === "") return "";

  return dayMonth.endsWith("bar") ? dayMonth.replace(/bar$/, "bra") : `${dayMonth}a`;
}

// Reuses a valid YMD month/day in another year. Returns null for missing days,
// such as 29 February in a non-leap year.
export function ymdWithYear(ymd: string, year: number): string | null {
  const parts = parseYmd(ymd);

  if (!parts) return null;
  if (!Number.isSafeInteger(year)) return null;
  if (year < 1 || year > 9999) return null;

  const candidate = toYmd({ ...parts, year });

  return isValidYmd(candidate) ? candidate : null;
}

// Badge parts for "YYYY-MM-DD": { month: "JUN", day: "16", weekday: "PON" }.
export function getYmdBadgeParts(
  ymd: string,
): { month: string; day: string; weekday: string } | null {
  const parts = parseYmd(ymd);

  if (!parts) return null;

  const weekday = WEEKDAYS_ABBR_BS[utcWeekday(parts)];

  return {
    month: MONTHS_ABBR_BS[parts.month - 1] ?? "",
    day: pad2(parts.day),
    weekday: weekday ?? "",
  };
}

// ---- DateTime <-> YMD bridge (for the DateTime column) ------------------
// We store ImportantDate.date as UTC midnight, so the calendar day is the
// UTC date. These convert between the DB `Date` and the "YYYY-MM-DD" form
// the form input and the formatters use.

// "YYYY-MM-DD" -> Date at UTC midnight. Returns null for invalid input.
export function ymdToUtcDate(ymd: string): Date | null {
  if (!isValidYmd(ymd)) return null;

  return new Date(`${ymd}T00:00:00.000Z`);
}

// The same for a day that is already checked, so it always has a stored value.
export function storedDay(ymd: string): Date {
  const date = ymdToUtcDate(ymd);

  invariant(date, "Only a real calendar day can be stored");

  return date;
}

// A stored Date (UTC midnight) -> "YYYY-MM-DD" using UTC parts.
export function dateToYmd(value: Date | string | number): string {
  const dt = new Date(value);

  if (Number.isNaN(dt.getTime())) return "";

  return toYmd({
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  });
}

// Whether a stored calendar day is after today in the site timezone.
export function isFutureDay(day: Date): boolean {
  return dateToYmd(day) > getTodayYmd();
}

// Calendar arithmetic on "YYYY-MM-DD". UTC days have no clock changes.
export function addDaysToYmd(ymd: string, days: number): string {
  const date = ymdToUtcDate(ymd);

  return date ? dateToYmd(date.getTime() + days * DAY_MS) : "";
}

// Negative when `to` is earlier.
export function daysBetween(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / DAY_MS;
}

// ---- Upcoming window ----------------------------------------------------

export type DayWindow = {
  fromYmd: string;
  /** Exclusive. */
  untilYmd: string;
};

// The 12 months starting today, so a yearly date appears exactly once.
export function upcomingWindow(todayYmd: string): DayWindow {
  const nextYear = Number(todayYmd.slice(0, 4)) + 1;

  return {
    fromYmd: todayYmd,
    // Only 29 February has no counterpart; its window ends with that month.
    untilYmd: ymdWithYear(todayYmd, nextYear) ?? `${nextYear}-03-01`,
  };
}

// ---- Site wall clock -> instant -----------------------------------------

// The instant when clocks in the site timezone show `minute` minutes after
// midnight on `ymd`. The offset is read twice because the first guess can land
// on the other side of a clock change.
export function siteInstant(ymd: string, minute: number): Date {
  const wallClock = Date.parse(`${ymd}T00:00:00.000Z`) + minute * MINUTE_MS;
  const guess = wallClock - siteOffsetMs(wallClock);

  return new Date(wallClock - siteOffsetMs(guess));
}

/** Whether clocks in the site timezone are moved forward at noon on `ymd`. */
export function isSummerTime(ymd: string): boolean {
  return noonOffsetMs(ymd) > noonOffsetMs(`${ymd.slice(0, 4)}-01-01`);
}

function noonOffsetMs(ymd: string): number {
  return siteOffsetMs(Date.parse(`${ymd}T12:00:00.000Z`));
}

/** The first Friday on or after `ymd`. */
export function fridayFrom(ymd: string): string {
  const parts = parseYmd(ymd);

  return parts ? addDaysToYmd(ymd, (5 - utcWeekday(parts) + 7) % 7) : "";
}

function siteOffsetMs(instant: number): number {
  const local = siteDateTime(instant);

  invariant(local, "The instant must be a valid date");

  return Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute) - instant;
}
