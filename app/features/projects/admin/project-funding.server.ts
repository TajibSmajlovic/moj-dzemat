import type { SubmissionResult } from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";

import {
  contributionsSchema,
  fundingSchema,
  type ContributionSettings,
} from "#app/features/projects/project-schema";
import { prisma } from "#app/server/db.server";
import { logger } from "#app/server/logger.server";

export async function getFundingHistory(projectId: string) {
  return prisma.projectFundingEntry.findMany({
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
}

export type FundingHistoryEntry = Awaited<ReturnType<typeof getFundingHistory>>[number];

export async function getContributionSettings(
  projectId: string,
): Promise<ContributionSettings | null> {
  return prisma.projectContributions.findUnique({
    where: { projectId },
    omit: { projectId: true, updatedAt: true },
  });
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
    // The form carries the id of the entry it was opened on, empty before the first one.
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

export async function saveContributions(
  projectId: string,
  formData: FormData,
  userId: string,
): Promise<SaveResult> {
  const saved = await getContributionSettings(projectId);
  const submission = parseWithZod(formData, { schema: contributionsSchema(saved) });

  if (submission.status !== "success") return { kind: "invalid", result: submission.reply() };

  const { fundraising, confirmAccountChange: _confirmed, ...settings } = submission.value;

  await prisma.project.update({
    where: { id: projectId },
    data: {
      fundraising,
      contributions: { upsert: { create: settings, update: settings } },
    },
  });
  logger.info({ projectId, userId, fundraising }, "project contributions saved");

  return { kind: "saved" };
}
