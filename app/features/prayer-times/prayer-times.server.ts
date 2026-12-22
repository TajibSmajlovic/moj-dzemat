import type { PrayerTimes } from "#app/features/prayer-times/prayer-times";
import { addDaysToYmd, getTodayYmd, siteDayOf } from "#app/lib/date";
import { prisma } from "#app/server/db.server";
import { logger } from "#app/server/logger.server";

const PRAYER_TIMES_ID = "default";

/** Sabah moves with the sunrise, so an older time is probably no longer right. */
const SABAH_CHECK_DAYS = 60;

const NO_TIMES: PrayerTimes = {
  sabahMinute: null,
  dzumaWinterMinute: null,
  dzumaSummerMinute: null,
  teravijaMinute: null,
  teravijaFrom: null,
  teravijaUntil: null,
  bajramMinute: null,
  bajramOn: null,
};

export async function getPrayerTimes(): Promise<PrayerTimes> {
  const saved = await prisma.prayerTimes.findUnique({
    where: { id: PRAYER_TIMES_ID },
    omit: { id: true, updatedAt: true },
  });

  return saved ?? NO_TIMES;
}

/** The day someone last saved the times, and whether sabah needs another look. */
export async function getLastSaved(): Promise<{ day: string; checkSabah: boolean } | null> {
  const saved = await prisma.prayerTimes.findUnique({
    where: { id: PRAYER_TIMES_ID },
    select: { sabahMinute: true, updatedAt: true },
  });

  if (!saved) return null;

  const day = siteDayOf(saved.updatedAt);

  return {
    day,
    checkSabah: saved.sabahMinute !== null && addDaysToYmd(day, SABAH_CHECK_DAYS) <= getTodayYmd(),
  };
}

export async function savePrayerTimes(times: PrayerTimes, userId: string) {
  await prisma.prayerTimes.upsert({
    where: { id: PRAYER_TIMES_ID },
    create: { id: PRAYER_TIMES_ID, ...times },
    update: times,
  });
  logger.info({ userId }, "prayer times saved");
}
