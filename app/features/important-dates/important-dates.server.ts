import type { Prisma } from "#generated/prisma/client";

import type { ReminderTiming } from "#app/features/important-dates/important-date-schema";
import { dateToYmd, getTodayYmd, ymdToUtcDate, ymdWithYear, type DayWindow } from "#app/lib/date";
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

// Each row appears at most once: a yearly row at its next occurrence, without
// changing the stored date.
export async function getUpcomingImportantDates({
  fromYmd,
  untilYmd,
}: DayWindow): Promise<PublicImportantDate[]> {
  const from = ymdToUtcDate(fromYmd);
  const until = ymdToUtcDate(untilYmd);

  invariant(from && until, "The window must have valid days");

  const candidates = await prisma.importantDate.findMany({
    where: {
      OR: [
        { recursYearly: false, date: { gte: from, lt: until } },
        { recursYearly: true, date: { lt: until } },
      ],
    },
    select: candidateSelect,
  });

  return candidates.flatMap(({ id, title, description, recursYearly, date: sourceDate }) => {
    const date = recursYearly ? getNextYearlyOccurrence(sourceDate, fromYmd) : sourceDate;

    return date >= from && date < until ? { id, title, date, description } : [];
  });
}

/**
   Admin sees ALL rows. Upcoming dates come first (nearest first), then
   past dates (most recently passed first) so the admin's attention lands
   on what is coming up while still keeping the full history reachable.
 */
export async function getAdminImportantDates(): Promise<AdminImportantDateRow[]> {
  const todayYmd = getTodayYmd();
  const dates = await prisma.importantDate.findMany({ select: adminSelect });

  return [...dates].sort((left, right) => compareAdminDates(left, right, todayYmd));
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
