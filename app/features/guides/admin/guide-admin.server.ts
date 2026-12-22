import type { Prisma } from "#generated/prisma/client";

import type { GuideTopicId } from "#app/features/guides/admin/guide-topics";
import type { GuideValues } from "#app/features/guides/guide-schema";
import { isBlankHtml } from "#app/lib/plain-text-html";
import { freeSlug, slugify } from "#app/lib/slugify";
import { prisma } from "#app/server/db.server";
import { logger } from "#app/server/logger.server";
import { sanitizeRichText } from "#app/server/rich-text.server";

const NAMELESS_SLUG = "uputa";

type SaveArgs = { values: GuideValues; publish: boolean; userId: string };

function storedText({ body, contacts: _chosen, ...values }: GuideValues) {
  const clean = sanitizeRichText(body);

  return { ...values, body: isBlankHtml(clean) ? "" : clean };
}

/** Leaves out a contact that was deleted while the editor was choosing. */
function callable(tx: Prisma.TransactionClient, ids: string[]) {
  return tx.contact.findMany({
    where: { id: { in: ids }, phone: { not: null } },
    select: { id: true },
  });
}

function slugForTitle(tx: Prisma.TransactionClient, title: string, id?: string) {
  return freeSlug(
    slugify(title) || NAMELESS_SLUG,
    async (slug) =>
      (await tx.guide.findFirst({
        where: { slug, ...(id && { NOT: { id } }) },
        select: { id: true },
      })) !== null,
  );
}

export async function createGuide({
  values,
  topic,
  publish,
  userId,
}: SaveArgs & { topic: GuideTopicId | null }) {
  const guide = storedText(values);
  const created = await prisma.$transaction(async (tx) => {
    const last = await tx.guide.aggregate({ _max: { position: true } });

    return tx.guide.create({
      data: {
        ...guide,
        topic,
        slug: await slugForTitle(tx, guide.title),
        visibility: publish ? "published" : "draft",
        position: (last._max.position ?? -1) + 1,
        contacts: { connect: await callable(tx, values.contacts) },
      },
      select: { id: true },
    });
  });

  logger.info({ guideId: created.id, userId, publish }, "guide created");

  return created;
}

/** The address follows the title only until the guide is first published. */
export async function updateGuide(id: string, { values, publish, userId }: SaveArgs) {
  const guide = storedText(values);

  await prisma.$transaction(async (tx) => {
    const { visibility } = await tx.guide.findUniqueOrThrow({
      where: { id },
      select: { visibility: true },
    });

    await tx.guide.update({
      where: { id },
      data: {
        ...guide,
        ...(visibility === "draft" && { slug: await slugForTitle(tx, guide.title, id) }),
        ...(publish && { visibility: "published" }),
        contacts: { set: await callable(tx, values.contacts) },
      },
    });
  });

  logger.info({ guideId: id, userId, publish }, "guide updated");
}

/** A draft stays a draft, because hiding it would lock its address. */
export async function hideGuide(id: string, userId: string) {
  await prisma.guide.updateMany({
    where: { id, visibility: "published" },
    data: { visibility: "hidden" },
  });
  logger.info({ guideId: id, userId }, "guide hidden");
}

export async function deleteGuide(id: string, userId: string) {
  await prisma.guide.deleteMany({ where: { id } });
  logger.info({ guideId: id, userId }, "guide deleted");
}

/** Stores the order the editor saw. A guide deleted meanwhile is skipped. */
export async function reorderGuides(ids: string[]) {
  await prisma.$transaction(
    ids.map((id, position) => prisma.guide.updateMany({ where: { id }, data: { position } })),
  );
}
