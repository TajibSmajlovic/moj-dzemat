import type { Prisma } from "#generated/prisma/client";

import { publicFunding, lastNewsOn } from "#app/features/projects/project-progress";
import type { ProjectBasics } from "#app/features/projects/project-schema";
import { sortProjects } from "#app/features/projects/project-status";
import { isBlankHtml } from "#app/lib/plain-text-html";
import { freeSlug, slugify } from "#app/lib/slugify";
import { prisma } from "#app/server/db.server";
import { logger } from "#app/server/logger.server";
import { sanitizeRichText } from "#app/server/rich-text.server";

const NAMELESS_SLUG = "projekat";

const latestFunding = {
  orderBy: { id: "desc" },
  take: 1,
  select: { id: true, raised: true, asOf: true, goal: true },
} satisfies Prisma.Project$fundingEntriesArgs;

const confirmedAmounts = { where: { raised: { not: null } } } as const;

export async function getAdminProjects() {
  const projects = await prisma.project.findMany({
    select: {
      id: true,
      name: true,
      slug: true,
      visibility: true,
      status: true,
      fundraising: true,
      showOnHome: true,
      createdAt: true,
      fundingEntries: latestFunding,
      phases: { select: { status: true, endsOn: true } },
      posts: {
        where: { status: "published" },
        orderBy: { publishedAt: "desc" },
        take: 1,
        select: { publishedAt: true },
      },
      _count: { select: { fundingEntries: confirmedAmounts } },
    },
  });

  return sortProjects(
    projects.map(({ fundingEntries, phases, posts, _count, ...project }) => {
      const [latest] = fundingEntries;

      return {
        ...project,
        funding: latest ?? null,
        hasConfirmedAmount: _count.fundingEntries > 0,
        lastNewsOn: lastNewsOn({
          funding: publicFunding(project.fundraising, latest),
          phases,
          latestPostAt: posts[0]?.publishedAt,
        }),
      };
    }),
  );
}

export type AdminProjectRow = Awaited<ReturnType<typeof getAdminProjects>>[number];

/** What every page of one project shows in its header. */
export async function getAdminProjectHeader(id: string) {
  return prisma.project.findUnique({
    where: { id },
    select: { id: true, name: true, slug: true, visibility: true, status: true, fundraising: true },
  });
}

type SaveArgs = { values: ProjectBasics; publish: boolean; userId: string };

function storedTexts({ name, summary, body, status, startsOn, plannedEndOn }: ProjectBasics) {
  const clean = sanitizeRichText(body);

  return {
    name,
    summary,
    body: isBlankHtml(clean) ? "" : clean,
    status,
    startsOn,
    plannedEndOn,
  };
}

function slugForName(tx: Prisma.TransactionClient, name: string, id?: string) {
  return freeSlug(
    slugify(name) || NAMELESS_SLUG,
    async (slug) =>
      (await tx.project.findFirst({
        where: { slug, ...(id && { NOT: { id } }) },
        select: { id: true },
      })) !== null,
  );
}

export async function createProject({ values, publish, userId }: SaveArgs) {
  const project = await prisma.$transaction(async (tx) =>
    tx.project.create({
      data: {
        ...storedTexts(values),
        slug: await slugForName(tx, values.name),
        visibility: publish ? "published" : "draft",
      },
      select: { id: true },
    }),
  );

  logger.info({ projectId: project.id, userId, publish }, "project created");

  return project;
}

/** The address follows the name only until the project is first published. */
export async function updateProject(id: string, { values, publish, userId }: SaveArgs) {
  await prisma.$transaction(async (tx) => {
    const { visibility } = await tx.project.findUniqueOrThrow({
      where: { id },
      select: { visibility: true },
    });

    await tx.project.update({
      where: { id },
      data: {
        ...storedTexts(values),
        ...(visibility === "draft" && { slug: await slugForName(tx, values.name, id) }),
        ...(publish && { visibility: "published" }),
      },
    });
  });

  logger.info({ projectId: id, userId, publish }, "project updated");
}

/** Publishing needs the texts visitors read. Repeating either action changes nothing. */
export async function publishProject(
  id: string,
  userId: string,
): Promise<"published" | "incomplete"> {
  const project = await prisma.project.findUniqueOrThrow({
    where: { id },
    select: { summary: true, body: true },
  });

  if (!project.summary || !project.body) return "incomplete";

  await prisma.project.update({ where: { id }, data: { visibility: "published" } });
  logger.info({ projectId: id, userId }, "project published");

  return "published";
}

export async function hideProject(id: string, userId: string) {
  await prisma.project.updateMany({
    where: { id, visibility: "published" },
    data: { visibility: "hidden" },
  });
  logger.info({ projectId: id, userId }, "project hidden");
}

export async function toggleProjectOnHome(id: string, userId: string): Promise<boolean> {
  const { showOnHome } = await prisma.project.findUniqueOrThrow({
    where: { id },
    select: { showOnHome: true },
  });

  await prisma.project.update({ where: { id }, data: { showOnHome: !showOnHome } });
  logger.info({ projectId: id, userId, showOnHome: !showOnHome }, "project homepage toggled");

  return !showOnHome;
}

/**
   Deletes a project that never had a confirmed amount. Entries that only
   set a goal go with it; a confirmed one is kept by the database relation.
 */
export async function deleteProject(
  id: string,
  userId: string,
): Promise<"deleted" | "has-confirmed-amount"> {
  const result = await prisma.$transaction(async (tx) => {
    const confirmed = await tx.projectFundingEntry.count({
      where: { projectId: id, ...confirmedAmounts.where },
    });

    if (confirmed > 0) return "has-confirmed-amount" as const;

    await tx.projectFundingEntry.deleteMany({ where: { projectId: id } });
    await tx.project.delete({ where: { id } });

    return "deleted" as const;
  });

  logger.info({ projectId: id, userId, result }, "project deletion requested");

  return result;
}
