import type { PublicImportantDate } from "#app/features/important-dates/important-dates.server";
import type { CalendarLinks } from "#app/lib/calendar-entry";
import { dateToYmd } from "#app/lib/date";

/**
   One row of the homepage list. Important dates and events announced by
   other features share it; the route turns those events into entries.
 */
export type UpcomingEntry = {
  key: string;
  day: string; // "YYYY-MM-DD"
  /** Orders entries of the same day. Never shown. */
  dayPosition: number;
  title: string;
  description: string | null;
  timeLabel: string | null;
  location: string | null;
  /** Further days of the same event, named in its row instead of repeating it. */
  laterDays: string[];
  /** The announcement an entry comes from; an important date has none. */
  announcement: { href: string; calendar: CalendarLinks } | null;
};

const ALL_DAY_POSITION = -1;

export function upcomingEntries(
  dates: PublicImportantDate[],
  announced: UpcomingEntry[],
): UpcomingEntry[] {
  // The project targets ES2022, where Array#toSorted is not available.
  // eslint-disable-next-line unicorn/no-array-sort
  return [...dates.map((date) => importantDateEntry(date)), ...announced].sort(
    (left, right) =>
      left.day.localeCompare(right.day) ||
      left.dayPosition - right.dayPosition ||
      left.title.localeCompare(right.title, "bs") ||
      left.key.localeCompare(right.key),
  );
}

function importantDateEntry({ id, title, date, description }: PublicImportantDate): UpcomingEntry {
  return {
    key: id,
    day: dateToYmd(date),
    dayPosition: ALL_DAY_POSITION,
    title,
    description,
    timeLabel: null,
    location: null,
    laterDays: [],
    announcement: null,
  };
}
