import type { Prisma } from "#generated/prisma/client";

import { publicFunding, lastNewsOn } from "#app/features/projects/project-progress";
import { projectCoverSrc } from "#app/features/projects/project-routes";
import type { ProjectBasics } from "#app/features/projects/project-schema";
import { sortProjects, type ProjectStatus } from "#app/features/projects/project-status";
import { projectCardPhotos } from "#app/features/projects/public-projects.server";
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
      summary: true,
      body: true,
      fundingEntries: latestFunding,
      phases: {
        orderBy: [{ position: "asc" }, { id: "asc" }],
        select: { name: true, status: true, endsOn: true },
      },
      ...projectCardPhotos,
    },
  });

  return sortProjects(
    projects.map(({ fundingEntries, phases, images, posts, summary, body, ...project }) => {
      const [latest] = fundingEntries;

      return {
        ...project,
        isReady: isReadyToPublish({ summary, body }),
        funding: latest ?? null,
        coverSrc: projectCoverSrc({ images, posts }),
        activePhases: phases.filter(({ status }) => status === "active").map(({ name }) => name),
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
  const record = await prisma.project.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      slug: true,
      visibility: true,
      status: true,
      fundraising: true,
      summary: true,
      body: true,
      _count: { select: { images: true } },
    },
  });

  if (!record) return null;

  const { summary, body, _count, ...project } = record;

  return {
    ...project,
    isReady: isReadyToPublish({ summary, body }),
    /** What visitors would find, for the list of things a draft still needs. */
    has: { summary: summary !== "", body: body !== "", cover: _count.images > 0 },
  };
}

type SaveArgs = { values: ProjectBasics; publish: boolean; userId: string };

function storedBasics({ name, summary, body, startsOn, plannedEndOn }: ProjectBasics) {
  const clean = sanitizeRichText(body);

  return {
    name,
    summary,
    body: isBlankHtml(clean) ? "" : clean,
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
        ...storedBasics(values),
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
        ...storedBasics(values),
        ...(visibility === "draft" && { slug: await slugForName(tx, values.name, id) }),
        ...(publish && { visibility: "published" }),
      },
    });
  });

  logger.info({ projectId: id, userId, publish }, "project updated");
}

/** Publishing needs the texts visitors read. */
function isReadyToPublish({ summary, body }: { summary: string; body: string }): boolean {
  return summary !== "" && body !== "";
}

/** Repeating either action changes nothing. */
export async function publishProject(
  id: string,
  userId: string,
): Promise<"published" | "incomplete"> {
  const project = await prisma.project.findUniqueOrThrow({
    where: { id },
    select: { summary: true, body: true },
  });

  if (!isReadyToPublish(project)) return "incomplete";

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

export async function setProjectStatus(id: string, status: ProjectStatus, userId: string) {
  await prisma.project.update({ where: { id }, data: { status } });
  logger.info({ projectId: id, userId, status }, "project status changed");
}

export async function setProjectOnHome(id: string, showOnHome: boolean, userId: string) {
  await prisma.project.update({ where: { id }, data: { showOnHome } });
  logger.info({ projectId: id, userId, showOnHome }, "project homepage choice set");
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
      where: { projectId: id, raised: { not: null } },
    });

    if (confirmed > 0) return "has-confirmed-amount" as const;

    await tx.projectFundingEntry.deleteMany({ where: { projectId: id } });
    await tx.project.deleteMany({ where: { id } });

    return "deleted" as const;
  });

  logger.info({ projectId: id, userId, result }, "project deletion requested");

  return result;
}
