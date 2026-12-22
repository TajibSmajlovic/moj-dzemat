import { mentionsBankAccount } from "#app/lib/bank-account";
import { slugify } from "#app/lib/slugify";
import { prisma } from "#app/server/db.server";
import { logger } from "#app/server/logger.server";

const SEARCH_RESULT_LIMIT = 10;

const newestFirst = [{ publishedAt: "desc" }, { id: "desc" }] as const;

export async function getProjectOptions() {
  return prisma.project.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

export async function getLinkedPosts(projectId: string) {
  const posts = await prisma.post.findMany({
    where: { projectId },
    orderBy: [...newestFirst],
    select: { id: true, title: true, type: true, status: true, publishedAt: true, body: true },
  });

  return posts.map(({ body, ...post }) => ({
    ...post,
    // The page adds current details to a sergija, so typed ones would only go stale.
    hasTypedAccount: post.type === "sergija" && mentionsBankAccount(body),
  }));
}

/** Titles with every searched word, without regard to case or Bosnian letters. */
export async function findPostsToLink(projectId: string, query: string) {
  const words = slugify(query).split("-").filter(Boolean);

  if (words.length === 0) return [];

  const posts = await prisma.post.findMany({
    where: { OR: [{ projectId: null }, { projectId: { not: projectId } }] },
    orderBy: [...newestFirst],
    select: {
      id: true,
      title: true,
      type: true,
      status: true,
      publishedAt: true,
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
export async function linkPost(postId: string, projectId: string, userId: string) {
  await prisma.post.update({ where: { id: postId }, data: { projectId } });
  logger.info({ postId, projectId, userId }, "post linked to project");
}

export async function unlinkPost(postId: string, projectId: string, userId: string) {
  await prisma.post.updateMany({ where: { id: postId, projectId }, data: { projectId: null } });
  logger.info({ postId, projectId, userId }, "post unlinked from project");
}
