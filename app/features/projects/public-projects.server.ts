import type { Prisma } from "#generated/prisma/client";

import {
  publicContributions,
  type CommunityAccount,
} from "#app/features/projects/project-contributions";
import { lastNewsOn, publicFunding } from "#app/features/projects/project-progress";
import { projectCoverSrc } from "#app/features/projects/project-routes";
import {
  sortProjects,
  matchesFilter,
  type ProjectFilter,
} from "#app/features/projects/project-status";
import { prisma } from "#app/server/db.server";

export const HOME_PROJECT_LIMIT = 3;

const published = { visibility: "published" } as const;

/** Only the current state. The history behind it is for editors. */
const currentFunding = {
  orderBy: { id: "desc" },
  take: 1,
  select: { raised: true, asOf: true, goal: true },
} satisfies Prisma.Project$fundingEntriesArgs;

export const firstImage = {
  orderBy: [{ position: "asc" }, { id: "asc" }],
  take: 1,
  select: { id: true },
} satisfies Prisma.Post$imagesArgs;

/** The cover, and the published posts whose photos stand in for a missing one. */
export const projectCardPhotos = {
  images: firstImage,
  posts: {
    where: { status: "published" },
    orderBy: { publishedAt: "desc" },
    select: { publishedAt: true, images: firstImage },
  },
} satisfies Prisma.ProjectSelect;

export const savedContributions = {
  omit: { projectId: true },
  include: { personalContact: { select: { role: true, name: true, phone: true } } },
} satisfies Prisma.Project$contributionsArgs;

export async function hasPublicProjects(): Promise<boolean> {
  return (await prisma.project.findFirst({ where: published, select: { id: true } })) !== null;
}

async function publicCards(where: Prisma.ProjectWhereInput) {
  const projects = await prisma.project.findMany({
    where: { ...where, ...published },
    select: {
      slug: true,
      name: true,
      summary: true,
      status: true,
      fundraising: true,
      createdAt: true,
      fundingEntries: currentFunding,
      phases: { select: { status: true, endsOn: true } },
      ...projectCardPhotos,
    },
  });

  return sortProjects(
    projects.map((project) => {
      const funding = publicFunding(project.fundraising, project.fundingEntries[0]);

      return {
        slug: project.slug,
        name: project.name,
        summary: project.summary,
        status: project.status,
        createdAt: project.createdAt,
        coverSrc: projectCoverSrc(project),
        funding,
        lastNewsOn: lastNewsOn({
          funding,
          phases: project.phases,
          latestPostAt: project.posts[0]?.publishedAt,
        }),
      };
    }),
  );
}

export type ProjectCardData = Awaited<ReturnType<typeof publicCards>>[number];

export async function getPublicProjectCards(filter: ProjectFilter): Promise<ProjectCardData[]> {
  const projects = await publicCards({});

  return projects.filter(({ status }) => matchesFilter(status, filter));
}

export async function getHomeProjectCards(): Promise<ProjectCardData[]> {
  const projects = await publicCards({ showOnHome: true });

  return projects.slice(0, HOME_PROJECT_LIMIT);
}

const projectPageSelect = {
  id: true,
  slug: true,
  name: true,
  summary: true,
  body: true,
  visibility: true,
  status: true,
  fundraising: true,
  startsOn: true,
  plannedEndOn: true,
  fundingEntries: currentFunding,
  contributions: savedContributions,
  phases: {
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: { id: true, name: true, description: true, status: true, endsOn: true },
  },
  images: {
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: { id: true, altText: true, width: true, height: true },
  },
} satisfies Prisma.ProjectSelect;

type ProjectPageRecord = Prisma.ProjectGetPayload<{ select: typeof projectPageSelect }>;

/** Everything the page may show. Payment details leave the server only when visitors may use them. */
function toProjectPage(
  { fundingEntries, contributions, visibility, images, ...project }: ProjectPageRecord,
  communityAccount: CommunityAccount | null,
) {
  const [cover, ...photos] = images;

  return {
    ...project,
    cover: cover ?? null,
    photos,
    funding: publicFunding(project.fundraising, fundingEntries[0]),
    contributions: publicContributions(
      { visibility, fundraising: project.fundraising, contributions },
      communityAccount,
    ),
  };
}

export type ProjectPageData = ReturnType<typeof toProjectPage>;

export async function getPublicProject(
  slug: string,
  communityAccount: CommunityAccount | null,
): Promise<ProjectPageData | null> {
  const project = await prisma.project.findFirst({
    where: { slug, ...published },
    select: projectPageSelect,
  });

  return project && toProjectPage(project, communityAccount);
}

/** The page as visitors would see it if the project were published now. */
export async function getProjectPreview(
  id: string,
  communityAccount: CommunityAccount | null,
): Promise<ProjectPageData | null> {
  const project = await prisma.project.findUnique({ where: { id }, select: projectPageSelect });

  return project && toProjectPage({ ...project, ...published }, communityAccount);
}

/**
   What a linked post shows about its project; nothing while the project is
   not public. Payment details go with calls for help, not with every update.
 */
export async function getPostProject(
  { projectId, type }: { projectId: string | null; type: string },
  communityAccount: CommunityAccount | null,
) {
  if (!projectId) return null;

  const project = await prisma.project.findFirst({
    where: { id: projectId, ...published },
    select: {
      name: true,
      slug: true,
      visibility: true,
      fundraising: true,
      contributions: savedContributions,
    },
  });

  return (
    project && {
      name: project.name,
      slug: project.slug,
      contributions: type === "sergija" ? publicContributions(project, communityAccount) : [],
    }
  );
}

export async function getPublicProjectSitemap() {
  return prisma.project.findMany({
    where: published,
    orderBy: { updatedAt: "desc" },
    select: {
      slug: true,
      updatedAt: true,
      images: { orderBy: [{ position: "asc" }, { id: "asc" }], select: { id: true } },
    },
  });
}
