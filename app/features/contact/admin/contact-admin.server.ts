import { data } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";

import { contactSchema } from "#app/features/contact/contact-schema";
import {
  contactSelect,
  contactsInOrder,
  invalidateCommunityInfo,
} from "#app/features/contact/contact.server";
import { prisma } from "#app/server/db.server";
import { logger } from "#app/server/logger.server";

export async function getAdminContacts() {
  return prisma.contact.findMany({
    orderBy: contactsInOrder,
    select: {
      ...contactSelect,
      guides: { orderBy: { position: "asc" }, select: { title: true } },
    },
  });
}

export type AdminContact = Awaited<ReturnType<typeof getAdminContacts>>[number];

/** A contact deleted while someone was editing it is saved as a new one. */
export async function saveContact(
  formData: FormData,
  { forGuide, userId }: { forGuide: boolean; userId: string },
) {
  const editedId = formData.get("id");
  const id = typeof editedId === "string" ? editedId : "";
  const usedInGuides = await prisma.guide.count({ where: { contacts: { some: { id } } } });
  const submission = parseWithZod(formData, {
    schema: contactSchema({ phoneRequired: forGuide || usedInGuides > 0 }),
  });

  if (submission.status !== "success") {
    return {
      kind: "invalid" as const,
      response: data({ result: submission.reply() }, { status: 400 }),
    };
  }

  const values = submission.value;
  const contact = await prisma.$transaction(async (tx) => {
    const last = await tx.contact.aggregate({ _max: { position: true } });

    return tx.contact.upsert({
      where: { id },
      create: { ...values, position: (last._max.position ?? -1) + 1 },
      update: values,
      select: { id: true },
    });
  });

  invalidateCommunityInfo();
  logger.info({ contactId: contact.id, userId }, "contact saved");

  return { kind: "saved" as const, id: contact.id };
}

export async function deleteContact(id: string, userId: string) {
  await prisma.contact.deleteMany({ where: { id } });
  invalidateCommunityInfo();
  logger.info({ contactId: id, userId }, "contact deleted");
}

/** Stores the order the editor saw. A contact deleted meanwhile is skipped. */
export async function reorderContacts(ids: string[]) {
  await prisma.$transaction(
    ids.map((id, position) => prisma.contact.updateMany({ where: { id }, data: { position } })),
  );
  invalidateCommunityInfo();
}
