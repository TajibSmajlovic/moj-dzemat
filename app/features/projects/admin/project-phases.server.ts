import type { ProjectPhaseValues } from "#app/features/projects/project-schema";
import { getTodayYmd, ymdToUtcDate } from "#app/lib/date";
import { prisma } from "#app/server/db.server";
import { logger } from "#app/server/logger.server";

export async function getProjectPhases(projectId: string) {
  return prisma.projectPhase.findMany({
    where: { projectId },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: { id: true, name: true, description: true, status: true, endsOn: true },
  });
}

export type ProjectPhaseRow = Awaited<ReturnType<typeof getProjectPhases>>[number];

/**
   Without a phase id the values become a new last phase. So do the values of
   a phase another editor deleted meanwhile, because this editor still needs it.
 */
export async function savePhase(
  projectId: string,
  phaseId: string | null,
  values: ProjectPhaseValues,
  userId: string,
): Promise<"updated" | "added"> {
  const result = await prisma.$transaction(async (tx) => {
    if (phaseId) {
      const { count } = await tx.projectPhase.updateMany({
        where: { id: phaseId, projectId },
        data: values,
      });

      if (count > 0) return "updated";
    }

    const last = await tx.projectPhase.aggregate({
      where: { projectId },
      _max: { position: true },
    });

    await tx.projectPhase.create({
      data: { ...values, projectId, position: (last._max.position ?? -1) + 1 },
    });

    return "added";
  });

  logger.info({ projectId, phaseId, userId, result, status: values.status }, "project phase saved");

  return result;
}

/** The next step of a phase in one click. Repeating it never moves the day a phase ended. */
export async function advancePhase(
  projectId: string,
  phaseId: string,
  to: "active" | "completed",
  userId: string,
) {
  const finishing = to === "completed";

  await prisma.projectPhase.updateMany({
    where: { id: phaseId, projectId, status: finishing ? "active" : "planned" },
    data: { status: to, ...(finishing && { endsOn: ymdToUtcDate(getTodayYmd()) }) },
  });
  logger.info({ projectId, phaseId, userId, status: to }, "project phase advanced");
}

export async function deletePhase(projectId: string, phaseId: string, userId: string) {
  await prisma.projectPhase.deleteMany({ where: { id: phaseId, projectId } });
  logger.info({ projectId, phaseId, userId }, "project phase deleted");
}

/**
   Stores the order the editor saw. The full list makes a repeated request
   harmless, and a list that no longer matches the saved phases is refused.
 */
export async function reorderPhases(
  projectId: string,
  phaseIds: string[],
): Promise<"saved" | "stale"> {
  return prisma.$transaction(async (tx) => {
    const phases = await tx.projectPhase.findMany({ where: { projectId }, select: { id: true } });
    const saved = new Set(phases.map(({ id }) => id));
    const requested = new Set(phaseIds);
    const samePhases =
      phaseIds.length === saved.size &&
      requested.size === saved.size &&
      phaseIds.every((id) => saved.has(id));

    if (!samePhases) return "stale";

    for (const [position, id] of phaseIds.entries()) {
      await tx.projectPhase.update({ where: { id }, data: { position } });
    }

    return "saved";
  });
}
