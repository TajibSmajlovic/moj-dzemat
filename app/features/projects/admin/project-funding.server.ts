import type { SubmissionResult } from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";

import type { SavedContributions } from "#app/features/projects/project-contributions";
import { contributionsSchema, fundingSchema } from "#app/features/projects/project-schema";
import type { ProjectFundraising } from "#app/features/projects/project-status";
import { savedContributions } from "#app/features/projects/public-projects.server";
import { prisma } from "#app/server/db.server";
import { logger } from "#app/server/logger.server";

export async function getFundingHistory(projectId: string, showEmail: boolean) {
  const entries = await prisma.projectFundingEntry.findMany({
    where: { projectId },
    orderBy: { id: "desc" },
    select: {
      id: true,
      raised: true,
      asOf: true,
      goal: true,
      createdAt: true,
      editor: { select: { name: true, email: true } },
    },
  });

  return entries.map((entry) => ({
    ...entry,
    editor:
      entry.editor &&
      (showEmail ? entry.editor : { name: entry.editor.name ?? "Korisnik", email: null }),
  }));
}

export type FundingHistoryEntry = Awaited<ReturnType<typeof getFundingHistory>>[number];

export async function getContributionSettings(
  projectId: string,
): Promise<SavedContributions | null> {
  return prisma.projectContributions.findUnique({ where: { projectId }, ...savedContributions });
}

type SaveResult = { kind: "saved" } | { kind: "invalid"; result: SubmissionResult<string[]> };

/** `stale`: another editor saved after this form was opened. */
type SaveFundingResult = SaveResult | { kind: "stale" };

/**
   Adds an entry to the history. The form names the entry it was opened on,
   so two editors cannot silently overwrite each other, and saving the same
   values again adds nothing.
 */
export async function saveFunding(
  projectId: string,
  formData: FormData,
  editorId: string,
): Promise<SaveFundingResult> {
  return prisma.$transaction(async (tx) => {
    const current = await tx.projectFundingEntry.findFirst({
      where: { projectId },
      orderBy: { id: "desc" },
      select: { id: true, raised: true, asOf: true, goal: true },
    });
    const submission = parseWithZod(formData, { schema: fundingSchema(current?.raised ?? null) });
    // Both sides are empty before the first entry.
    const isCurrent = (formData.get("basedOn") ?? "") === String(current?.id ?? "");

    if (submission.status !== "success") {
      return isCurrent ? { kind: "invalid", result: submission.reply() } : { kind: "stale" };
    }

    const { raised, asOf, goal } = submission.value;
    const unchanged =
      raised === (current?.raised ?? null) &&
      goal === (current?.goal ?? null) &&
      (asOf?.getTime() ?? null) === (current?.asOf?.getTime() ?? null);

    if (unchanged) return { kind: "saved" };

    if (!isCurrent) return { kind: "stale" };

    await tx.projectFundingEntry.create({ data: { projectId, raised, asOf, goal, editorId } });
    logger.info({ projectId, userId: editorId }, "project amount confirmed");

    return { kind: "saved" };
  });
}

export async function setFundraising(
  projectId: string,
  fundraising: ProjectFundraising,
  userId: string,
) {
  await prisma.project.update({ where: { id: projectId }, data: { fundraising } });
  logger.info({ projectId, userId, fundraising }, "project fundraising changed");
}

export async function saveContributions(
  projectId: string,
  formData: FormData,
  userId: string,
): Promise<SaveResult> {
  const saved = await getContributionSettings(projectId);
  const submission = parseWithZod(formData, { schema: contributionsSchema(saved) });

  if (submission.status !== "success") return { kind: "invalid", result: submission.reply() };

  const { confirmAccountChange: _confirmed, ...settings } = submission.value;

  if (settings.personalContactId && !(await isCallable(settings.personalContactId))) {
    return {
      kind: "invalid",
      result: submission.reply({
        fieldErrors: { personalContactId: ["Kontakt više nije dostupan. Odaberite drugu osobu."] },
      }),
    };
  }

  await prisma.projectContributions.upsert({
    where: { projectId },
    create: { ...settings, projectId },
    update: settings,
  });
  logger.info({ projectId, userId }, "project contributions saved");

  return { kind: "saved" };
}

/** False when someone deleted the contact while an editor was choosing it. */
async function isCallable(contactId: string): Promise<boolean> {
  return (await prisma.contact.count({ where: { id: contactId, phone: { not: null } } })) > 0;
}
