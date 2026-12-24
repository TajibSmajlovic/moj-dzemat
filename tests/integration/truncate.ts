/**
   Empty every table in the integration database.

   Prisma is imported inside the function: the client reads `DATABASE_URL`
   on first load, and `setup.ts` is what points it at the test database.
 */
export async function truncateAllTables() {
  const { prisma } = await import("#app/server/db.server");

  // Order matters: children first so FK cascades don't surprise us.
  await prisma.reminderClock.deleteMany();
  await prisma.pushDelivery.deleteMany();
  await prisma.pushNotification.deleteMany();
  await prisma.pushSubscription.deleteMany();
  await prisma.postImage.deleteMany();
  await prisma.postVideo.deleteMany();
  await prisma.eventSignup.deleteMany();
  await prisma.postSignups.deleteMany();
  await prisma.postEvent.deleteMany();
  await prisma.post.deleteMany();
  await prisma.projectFundingEntry.deleteMany();
  await prisma.project.deleteMany();
  await prisma.session.deleteMany();
  await prisma.password.deleteMany();
  await prisma.user.deleteMany();
  await prisma.siteAnnouncement.deleteMany();
  await prisma.question.deleteMany();
  await prisma.importantDate.deleteMany();
  await prisma.communityInfo.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.prayerTimes.deleteMany();
  await prisma.guide.deleteMany();
}
