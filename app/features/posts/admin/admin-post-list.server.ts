import type { Prisma } from "#generated/prisma/client";

import { withRunningHighlights } from "#app/features/posts/post-highlight";
import { findPostsPinnedFirst } from "#app/features/posts/post-highlight.server";
import { ADMIN_POSTS_PAGE_SIZE, getPaginationState } from "#app/lib/pagination";
import { prisma } from "#app/server/db.server";

const adminPostListSelect = {
  id: true,
  slug: true,
  title: true,
  type: true,
  status: true,
  publishedAt: true,
  featured: true,
  featuredUntil: true,
  pinned: true,
  pinnedUntil: true,
  images: {
    orderBy: { position: "asc" },
    select: { id: true },
  },
} satisfies Prisma.PostSelect;

export async function getAdminPostListPage({ page }: { page: number }) {
  const totalPosts = await prisma.post.count();
  const pagination = getPaginationState({
    page,
    pageSize: ADMIN_POSTS_PAGE_SIZE,
    totalItems: totalPosts,
  });

  if (pagination.totalPages > 0 && page > pagination.totalPages) {
    return { posts: [], pagination };
  }

  const posts = await findPostsPinnedFirst(
    (query) => prisma.post.findMany({ ...query, select: adminPostListSelect }),
    { where: {}, skip: pagination.skip, take: pagination.pageSize },
  );

  return { posts: posts.map((post) => withRunningHighlights(post)), pagination };
}
