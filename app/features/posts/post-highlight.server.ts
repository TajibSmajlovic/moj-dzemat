import type { Prisma } from "#generated/prisma/client";

import type { Highlight, HighlightKind } from "#app/features/posts/post-highlight";
import { getTodayYmd, ymdToUtcDate } from "#app/lib/date";
import { invariant } from "#app/lib/invariant";

/** Matches the posts whose highlight is running today, like `runningHighlight`. */
export function runningHighlightWhere(kind: HighlightKind): Prisma.PostWhereInput {
  const today = ymdToUtcDate(getTodayYmd());

  invariant(today, "Today must be a valid YMD date");

  return kind === "featured"
    ? { featured: true, OR: [{ featuredUntil: null }, { featuredUntil: { gte: today } }] }
    : { pinned: true, OR: [{ pinnedUntil: null }, { pinnedUntil: { gte: today } }] };
}

/** The columns that turn a highlight on, or off with `null`. */
export function highlightColumns(
  kind: HighlightKind,
  highlight: Highlight | null,
): Prisma.PostUpdateInput {
  const on = highlight !== null;
  const lastDay = highlight?.lastDay ?? null;

  return kind === "featured"
    ? { featured: on, featuredUntil: lastDay }
    : { pinned: on, pinnedUntil: lastDay };
}

const newestFirst: Prisma.PostOrderByWithRelationInput[] = [
  { publishedAt: "desc" },
  { createdAt: "desc" },
  { id: "desc" },
];

type PostPage = {
  where: Prisma.PostWhereInput;
  orderBy: Prisma.PostOrderByWithRelationInput[];
  skip: number;
  take: number;
};

/**
   One page of posts with running pins first, newest first within each group.
   Prisma cannot order by an expression, and ordering by the `pinned` column
   would keep expired pins on top, so this reads the two groups in turn.
 */
export async function findPostsPinnedFirst<T>(
  findMany: (page: PostPage) => Promise<T[]>,
  { where, skip = 0, take }: { where: Prisma.PostWhereInput; skip?: number; take: number },
): Promise<T[]> {
  const pinned = runningHighlightWhere("pinned");
  const pinnedSoFar = await findMany({
    where: { AND: [where, pinned] },
    orderBy: newestFirst,
    skip: 0,
    take: skip + take,
  });
  const onThisPage = pinnedSoFar.slice(skip);

  if (onThisPage.length === take) return onThisPage;

  const rest = await findMany({
    where: { AND: [where, { NOT: pinned }] },
    orderBy: newestFirst,
    skip: Math.max(0, skip - pinnedSoFar.length),
    take: take - onThisPage.length,
  });

  return [...onThisPage, ...rest];
}
