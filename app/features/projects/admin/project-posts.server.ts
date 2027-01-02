import type { Prisma } from "#generated/prisma/client";

import { firstImage } from "#app/features/projects/public-projects.server";
import { mentionsBankAccount } from "#app/lib/bank-account";
import { invariantResponse } from "#app/lib/invariant";
import { slugify } from "#app/lib/slugify";
import { prisma } from "#app/server/db.server";
import { logger } from "#app/server/logger.server";

const SEARCH_RESULT_LIMIT = 10;

const listedPost = {
  id: true,
  title: true,
  slug: true,
  type: true,
  status: true,
  publishedAt: true,
  images: firstImage,
} satisfies Prisma.PostSelect;

const newestFirst = [{ publishedAt: "desc" }, { id: "desc" }] as const;

export async function getProjectOptions() {
  return prisma.project.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

function visiblePosts(canEditPosts: boolean): Prisma.PostWhereInput {
  return canEditPosts ? {} : { status: "published" };
}

export async function getLinkedPosts(projectId: string, canEditPosts: boolean) {
  const posts = await prisma.post.findMany({
    where: { projectId, ...visiblePosts(canEditPosts) },
    orderBy: [...newestFirst],
    select: { ...listedPost, body: true },
  });

  return posts.map(({ body, ...post }) => ({
    ...post,
    // The page adds current details to a sergija, so typed ones would only go stale.
    hasTypedAccount: post.type === "sergija" && mentionsBankAccount(body),
  }));
}

/**
   Titles with every searched word, without regard to case or Bosnian letters.
   Without a search these are the newest posts, most often the ones to link.
 */
export async function findPostsToLink(projectId: string, query: string, canEditPosts: boolean) {
  const words = slugify(query).split("-").filter(Boolean);

  const posts = await prisma.post.findMany({
    where: {
      ...visiblePosts(canEditPosts),
      OR: [{ projectId: null }, { projectId: { not: projectId } }],
    },
    orderBy: [...newestFirst],
    select: {
      ...listedPost,
      project: { select: { name: true } },
    },
  });

  return posts
    .filter((post) => {
      const title = slugify(post.title, { maxLength: post.title.length * 2 });

      return words.every((word) => title.includes(word));
    })
    .slice(0, SEARCH_RESULT_LIMIT);
}

/** Changes only the link. Publication and its notification stay as they were. */
export async function linkPost(
  postId: string,
  projectId: string,
  userId: string,
  canEditPosts: boolean,
) {
  const result = await prisma.post.updateMany({
    where: { id: postId, ...visiblePosts(canEditPosts) },
    data: { projectId },
  });

  invariantResponse(result.count, "Objava nije pronađena.", { status: 404 });
  logger.info({ postId, projectId, userId }, "post linked to project");
}

export async function unlinkPost(
  postId: string,
  projectId: string,
  userId: string,
  canEditPosts: boolean,
) {
  const result = await prisma.post.updateMany({
    where: { id: postId, projectId, ...visiblePosts(canEditPosts) },
    data: { projectId: null },
  });

  invariantResponse(result.count, "Objava nije pronađena.", { status: 404 });
  logger.info({ postId, projectId, userId }, "post unlinked from project");
}
