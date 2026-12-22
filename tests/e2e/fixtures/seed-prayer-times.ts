import { prisma } from "../../../app/server/db.server";

/** Sabah and džuma. Teravija and Bajram depend on the day, so their rules are tested apart. */
export async function resetPrayerTimes() {
  await removePrayerTimes();
  await prisma.prayerTimes.create({
    data: { sabahMinute: 6 * 60 + 15, dzumaWinterMinute: 12 * 60, dzumaSummerMinute: 13 * 60 },
  });
}

export async function removePrayerTimes() {
  await prisma.prayerTimes.deleteMany();
}
