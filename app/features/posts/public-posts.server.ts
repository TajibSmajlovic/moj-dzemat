import type { Prisma } from "#generated/prisma/client";

import type { PostCardData } from "#app/features/posts/post-card-data";
import { currentEvent, splitByToday } from "#app/features/posts/post-event";
import { postEventSelect, toPostEvents } from "#app/features/posts/post-events.server";
import { plainExcerpt } from "#app/features/posts/post-excerpt";
import { runningHighlight } from "#app/features/posts/post-highlight";
import {
  findPostsPinnedFirst,
  runningHighlightWhere,
} from "#app/features/posts/post-highlight.server";
import { POST_TYPE_PARAM } from "#app/features/posts/post-routes";
import { isPostType, type PostTypeValue } from "#app/features/posts/post-type";
import { getTodayYmd } from "#app/lib/date";
import { prisma } from "#app/server/db.server";

export const HOME_POST_LIMIT = 6;
const FEATURED_POST_LIMIT = 5;

const publicPostCardSelect = {
  slug: true,
  title: true,
  body: true,
  type: true,
  publishedAt: true,
  pinned: true,
  pinnedUntil: true,
  events: { select: postEventSelect },
  images: {
    orderBy: { position: "asc" },
    take: 1,
    select: { id: true, width: true, height: true },
  },
} satisfies Prisma.PostSelect;

type PublicPostCardRecord = Prisma.PostGetPayload<{ select: typeof publicPostCardSelect }>;

export function getActivePostType(url: URL): PostTypeValue | "all" {
  const rawType = url.searchParams.get(POST_TYPE_PARAM);

  return isPostType(rawType) ? rawType : "all";
}

export async function getFeaturedPostCards() {
  return findPublicPostCards({
    where: { AND: [{ status: "published" }, runningHighlightWhere("featured")] },
    take: FEATURED_POST_LIMIT,
  });
}

function getPublicPostsWhere(activeType: PostTypeValue | "all"): Prisma.PostWhereInput {
  return activeType === "all" ? { status: "published" } : { status: "published", type: activeType };
}

export async function countPublicPosts({ activeType }: { activeType: PostTypeValue | "all" }) {
  return prisma.post.count({ where: getPublicPostsWhere(activeType) });
}

export async function getPublicPostCards({
  activeType,
  take,
}: {
  activeType: PostTypeValue | "all";
  take: number;
}) {
  if (activeType === "dogadjaj") return getPublicEventCards(take);

  return findPublicPostCards({ where: getPublicPostsWhere(activeType), take });
}

/** Events by when they take place: the soonest first, then the latest of those that passed. */
async function getPublicEventCards(take: number) {
  const posts = await prisma.post.findMany({
    where: getPublicPostsWhere("dogadjaj"),
    select: publicPostCardSelect,
  });
  const { upcoming, past } = splitByToday(
    posts.map((post) => ({ ...post, dates: toPostEvents(post.events) })),
    getTodayYmd(),
  );

  return [...upcoming, ...past].slice(0, take).map((post) => toPublicPostCard(post));
}

async function findPublicPostCards(query: { where: Prisma.PostWhereInput; take: number }) {
  const posts = await findPostsPinnedFirst(
    (page) => prisma.post.findMany({ ...page, select: publicPostCardSelect }),
    query,
  );

  return posts.map((post) => toPublicPostCard(post));
}

/** Published posts of a project, newest first, with every photo for its gallery. */
export async function getProjectPosts(projectId: string) {
  const posts = await prisma.post.findMany({
    where: { projectId, status: "published" },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    select: {
      slug: true,
      title: true,
      type: true,
      publishedAt: true,
      events: { select: postEventSelect },
      images: { orderBy: { position: "asc" }, select: { id: true, altText: true } },
    },
  });

  return {
    news: posts.map(({ images, events, ...post }) => ({
      ...post,
      event: cardEvent({ type: post.type, events }),
      thumbnailId: images[0]?.id ?? null,
    })),
    photos: posts.flatMap(({ title, images }) =>
      images.map((image) => ({ ...image, postTitle: title })),
    ),
  };
}

/** Only an event is found by its day. A smrtovnica stays with the day it was published. */
function cardEvent({
  type,
  events,
}: Pick<PublicPostCardRecord, "type" | "events">): PostCardData["event"] {
  if (type !== "dogadjaj") return null;

  const today = getTodayYmd();
  const day = currentEvent(toPostEvents(events), today)?.day;

  return day ? { day, passed: day < today } : null;
}

function toPublicPostCard(post: PublicPostCardRecord): PostCardData {
  const thumbnail = post.images[0];

  return {
    slug: post.slug,
    title: post.title,
    excerpt: plainExcerpt(post.body),
    type: post.type,
    publishedAt: post.publishedAt,
    event: cardEvent(post),
    pinned: runningHighlight(post.pinned, post.pinnedUntil) !== null,
    thumbnailId: thumbnail?.id ?? null,
    thumbnailIsPortrait: (thumbnail?.height ?? 0) > (thumbnail?.width ?? 0),
  };
}
