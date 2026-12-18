import type { Prisma } from "#generated/prisma/client";

import type { ReminderTiming } from "#app/features/important-dates/important-date-schema";
import { dateToYmd, getTodayYmd, ymdToUtcDate, ymdWithYear } from "#app/lib/date";
import { invariant } from "#app/lib/invariant";
import { prisma } from "#app/server/db.server";

export type PublicImportantDate = {
  id: string;
  title: string;
  date: Date; // UTC midnight; convert with dateToYmd() before display
  description: string | null;
};

export type AdminImportantDateRow = PublicImportantDate & {
  reminder: ReminderTiming;
  reminderMessage: string | null;
  nextReminderAt: Date | null;
  recursYearly: boolean;
  createdAt: Date;
};

type ImportantDateQueryOptions = {
  todayYmd?: string;
  selectedId?: string | null;
  selectedDay?: string | null;
};

const candidateSelect = {
  id: true,
  title: true,
  date: true,
  description: true,
  recursYearly: true,
  createdAt: true,
} satisfies Prisma.ImportantDateSelect;

const adminSelect = {
  ...candidateSelect,
  reminder: true,
  reminderMessage: true,
  nextReminderAt: true,
} satisfies Prisma.ImportantDateSelect;

type Candidate = Prisma.ImportantDateGetPayload<{ select: typeof candidateSelect }>;
type CurrentYearBounds = ReturnType<typeof getCurrentYearBounds>;

// Public dates are limited to the rest of the current calendar year.
// Annual rows are projected onto the current year without changing the stored row.
export async function getUpcomingImportantDates(
  options: ImportantDateQueryOptions = {},
): Promise<PublicImportantDate[]> {
  const bounds = getCurrentYearBounds(options.todayYmd);

  const candidates = await prisma.importantDate.findMany({
    where: {
      OR: [
        {
          recursYearly: false,
          date: { gte: bounds.todayUtc, lt: bounds.nextYearUtc },
        },
        {
          recursYearly: true,
          date: { lt: bounds.nextYearUtc },
        },
      ],
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: candidateSelect,
  });

  const occurrences = candidates.flatMap((candidate) => {
    const date = occurrenceIn(candidate, bounds.currentYear);

    return date && dateToYmd(date) >= bounds.todayYmd ? { ...candidate, date } : [];
  });

  occurrences.sort(
    (left, right) =>
      left.date.getTime() - right.date.getTime() ||
      left.createdAt.getTime() - right.createdAt.getTime() ||
      left.id.localeCompare(right.id),
  );

  const selected = await selectedNewYearOccurrence(options, bounds);

  return [...occurrences, ...selected].map(({ id, title, date, description }) => ({
    id,
    title,
    date,
    description,
  }));
}

/**
 * A previous-day reminder sent on 31 December links to 1 January, which falls
 * outside this year's list. That one occurrence is added so the link lands.
 */
async function selectedNewYearOccurrence(
  { selectedId, selectedDay }: ImportantDateQueryOptions,
  bounds: CurrentYearBounds,
): Promise<Candidate[]> {
  if (!bounds.todayYmd.endsWith("-12-31") || selectedDay !== bounds.nextYearYmd) {
    return [];
  }

  const row = selectedId
    ? await prisma.importantDate.findUnique({ where: { id: selectedId }, select: candidateSelect })
    : null;
  const date = row && occurrenceIn(row, bounds.currentYear + 1);

  return row && date?.getTime() === bounds.nextYearUtc.getTime() ? [{ ...row, date }] : [];
}

/** The row's occurrence in `year`, or `null` when it has none that year. */
function occurrenceIn(row: { date: Date; recursYearly: boolean }, year: number): Date | null {
  const startYear = row.date.getUTCFullYear();

  if (!row.recursYearly) {
    return startYear === year ? row.date : null;
  }

  return startYear <= year ? getYearlyOccurrenceDate(row.date, year) : null;
}

/**
   Admin sees ALL rows. Upcoming dates come first (nearest first), then
   past dates (most recently passed first) so the admin's attention lands
   on what is coming up while still keeping the full history reachable.
 */
export async function getAdminImportantDates(
  options: ImportantDateQueryOptions = {},
): Promise<AdminImportantDateRow[]> {
  const bounds = getCurrentYearBounds(options.todayYmd);
  const dates = await prisma.importantDate.findMany({ select: adminSelect });

  // The project targets ES2022, where Array#toSorted is not available.
  // eslint-disable-next-line unicorn/no-array-sort
  return [...dates].sort((left, right) => compareAdminDates(left, right, bounds.todayYmd));
}

function getCurrentYearBounds(todayOverride?: string) {
  const todayYmd = todayOverride ?? getTodayYmd();
  const currentYear = Number(todayYmd.slice(0, 4));
  const nextYearYmd = `${currentYear + 1}-01-01`;
  const todayUtc = ymdToUtcDate(todayYmd);
  const nextYearUtc = ymdToUtcDate(nextYearYmd);

  invariant(todayUtc, "Today must be a valid YMD date");
  invariant(nextYearUtc, "Next year boundary must be a valid YMD date");

  return { todayYmd, todayUtc, currentYear, nextYearYmd, nextYearUtc };
}

function getYearlyOccurrenceDate(sourceDate: Date, year: number): Date | null {
  const occurrenceYmd = ymdWithYear(dateToYmd(sourceDate), year);

  return occurrenceYmd ? ymdToUtcDate(occurrenceYmd) : null;
}

function compareAdminDates(
  left: AdminImportantDateRow,
  right: AdminImportantDateRow,
  todayYmd: string,
) {
  const leftSort = getAdminSortValue(left, todayYmd);
  const rightSort = getAdminSortValue(right, todayYmd);

  return (
    leftSort.group - rightSort.group ||
    leftSort.timestamp - rightSort.timestamp ||
    left.createdAt.getTime() - right.createdAt.getTime() ||
    left.id.localeCompare(right.id)
  );
}

function getAdminSortValue(date: AdminImportantDateRow, todayYmd: string) {
  if (date.recursYearly) {
    return { group: 0, timestamp: getNextYearlyOccurrence(date.date, todayYmd).getTime() };
  }

  const timestamp = date.date.getTime();

  if (dateToYmd(date.date) >= todayYmd) return { group: 0, timestamp };

  return { group: 1, timestamp: -timestamp };
}

function getNextYearlyOccurrence(sourceDate: Date, todayYmd: string): Date {
  const sourceYmd = dateToYmd(sourceDate);
  const sourceYear = Number(sourceYmd.slice(0, 4));
  const currentYear = Number(todayYmd.slice(0, 4));

  for (let year = Math.max(sourceYear, currentYear); year <= currentYear + 8; year += 1) {
    const occurrence = getYearlyOccurrenceDate(sourceDate, year);

    if (occurrence && dateToYmd(occurrence) >= todayYmd) return occurrence;
  }

  return sourceDate;
}
