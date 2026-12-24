import type { PrayerTimes as PrayerTimesRow } from "#generated/prisma/client";

import {
  addDaysToYmd,
  clockLabel,
  dateToYmd,
  formatYmdDayMonth,
  fridayFrom,
  isSummerTime,
} from "#app/lib/date";

/**
   Congregational prayers whose time only this mosque knows. Everything else is
   in the vaktija people already have, so none of it is repeated here.
 */
export type PrayerTimes = Omit<PrayerTimesRow, "id" | "updatedAt">;

export type ShownPrayer = { name: string; when: string };

export const BAJRAM_NOTICE_DAYS = 7;

export function shownPrayers(times: PrayerTimes, todayYmd: string): ShownPrayer[] {
  const { sabahMinute, teravijaMinute, bajramMinute, bajramOn } = times;
  // The next džuma decides, because the clocks change between two Fridays.
  const dzumaMinute = isSummerTime(fridayFrom(todayYmd))
    ? times.dzumaSummerMinute
    : times.dzumaWinterMinute;
  const prayers: ShownPrayer[] = [];

  if (sabahMinute !== null) prayers.push({ name: "Sabah", when: clockLabel(sabahMinute) });
  if (dzumaMinute !== null) prayers.push({ name: "Džuma", when: clockLabel(dzumaMinute) });

  if (teravijaMinute !== null && isTeravijaSeason(times, todayYmd)) {
    prayers.push({ name: "Teravija", when: clockLabel(teravijaMinute) });
  }

  if (bajramMinute !== null && bajramOn) {
    const day = dateToYmd(bajramOn);

    if (addDaysToYmd(day, -BAJRAM_NOTICE_DAYS) <= todayYmd && todayYmd <= day) {
      prayers.push({
        name: "Bajram-namaz",
        when: `${formatYmdDayMonth(day)} u ${clockLabel(bajramMinute)}`,
      });
    }
  }

  return prayers;
}

function isTeravijaSeason({ teravijaFrom, teravijaUntil }: PrayerTimes, todayYmd: string): boolean {
  if (!teravijaFrom || !teravijaUntil) return false;

  return dateToYmd(teravijaFrom) <= todayYmd && todayYmd <= dateToYmd(teravijaUntil);
}
