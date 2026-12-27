import { href, Link, redirect } from "react-router";

import { ChevronDown } from "lucide-react";
import { motion } from "motion/react";

import { PageMain } from "#app/components/layout/page-main";
import { BreadcrumbListJsonLd } from "#app/components/seo/breadcrumb-list-json-ld";
import { Button } from "#app/components/ui/button";
import { EventList } from "#app/features/posts/components/event-list";
import { NoPosts } from "#app/features/posts/components/no-posts";
import { PostCard } from "#app/features/posts/components/post-card";
import { PostFilter } from "#app/features/posts/components/post-filter";
import type { PostCardData } from "#app/features/posts/post-card-data";
import { getPublicEvents } from "#app/features/posts/post-events.server";
import { postsArchiveHref } from "#app/features/posts/post-routes";
import { formatPostArchiveTitle, type PostTypeValue } from "#app/features/posts/post-type";
import {
  countPublicPosts,
  getActivePostType,
  getPublicPostCards,
} from "#app/features/posts/public-posts.server";
import { NotificationOffer } from "#app/features/web-push/components/notification-offer";
import { dzemat, PRODUCT_NAME } from "#app/lib/branding";
import { getTodayYmd } from "#app/lib/date";
import { softFade, useEntranceMotion } from "#app/lib/motion";
import {
  getLoadMorePaginationState,
  type LoadMorePaginationState,
  parsePageParam,
  PUBLIC_POSTS_PAGE_SIZE,
} from "#app/lib/pagination";
import { getRootSiteUrl, useRootSiteUrl } from "#app/lib/root-loader-data";
import {
  ROBOTS_MAX_IMAGE_PREVIEW_LARGE,
  ROBOTS_NOINDEX_FOLLOW,
  buildPublicPageMeta,
  DEFAULT_SOCIAL_IMAGE,
  getDefaultSocialImageUrl,
} from "#app/lib/seo";
import { absoluteUrl } from "#app/lib/url";
import { useSuppressPublicRouteMotion } from "#app/platform/view-transitions/public-view-transition-provider";

import type { Route } from "./+types/_public.objave._index";

export function meta({ loaderData, matches }: Route.MetaArgs) {
  const siteUrl = getRootSiteUrl(matches);
  const title = `Objave džemata ${dzemat.name} — ${PRODUCT_NAME}`;
  const description = `Pregledajte obavijesti, događaje, hutbe i smrtovnice džemata ${dzemat.name}. Objave možete filtrirati po vrsti.`;
  const page =
    loaderData?.activeType === "all" && loaderData.pagination.totalPages > 0
      ? loaderData.pagination.page
      : 1;
  const canonical = absoluteUrl(siteUrl, postsArchiveHref({ page }));
  const isFiltered = loaderData?.activeType && loaderData.activeType !== "all";

  return buildPublicPageMeta({
    title,
    description,
    canonical,
    imageUrl: getDefaultSocialImageUrl(siteUrl),
    imageAlt: DEFAULT_SOCIAL_IMAGE.alt,
    robots: isFiltered
      ? `${ROBOTS_NOINDEX_FOLLOW},${ROBOTS_MAX_IMAGE_PREVIEW_LARGE}`
      : ROBOTS_MAX_IMAGE_PREVIEW_LARGE,
  });
}

export async function loader({ url }: Route.LoaderArgs) {
  const activeType = getActivePostType(url);

  if (activeType === "dogadjaj") {
    const todayYmd = getTodayYmd();

    // An event stays in one list for years, so all of them fit on one page.
    return { activeType, ...(await getPublicEvents(todayYmd)), todayYmd };
  }

  const page = parsePageParam(url.searchParams.get("page"));
  const totalPosts = await countPublicPosts({ activeType });
  const pagination = getLoadMorePaginationState({
    page,
    pageSize: PUBLIC_POSTS_PAGE_SIZE,
    totalItems: totalPosts,
  });

  if (pagination.totalPages > 0 && page > pagination.totalPages) {
    return redirect(postsArchiveHref({ page: pagination.totalPages, activeType }));
  }

  const posts =
    totalPosts > 0 ? await getPublicPostCards({ activeType, take: pagination.take }) : [];

  return { activeType, posts, pagination };
}

export default function ObjavePage({ loaderData }: Route.ComponentProps) {
  const { activeType } = loaderData;
  const archiveTitle = formatPostArchiveTitle(activeType);
  const siteUrl = useRootSiteUrl();
  const breadcrumbItems = siteUrl
    ? [
        { name: "Početna", url: absoluteUrl(siteUrl, href("/")) },
        { name: "Objave", url: absoluteUrl(siteUrl, href("/objave")) },
      ]
    : null;

  return (
    <>
      {breadcrumbItems ? <BreadcrumbListJsonLd items={breadcrumbItems} /> : null}

      <PageMain>
        <section className="mb-6 space-y-3 sm:mb-8 sm:space-y-4">
          <div className="space-y-1">
            <div className="flex min-h-11 items-center justify-between gap-3">
              <h1 className="font-display text-foreground text-2xl font-semibold text-balance sm:text-3xl">
                {archiveTitle}
              </h1>
              <NotificationOffer
                category={activeType === "smrtovnica" ? "obituaries" : "news"}
                label="Javi mi"
              />
            </div>
            <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed sm:text-base">
              {activeType === "dogadjaj"
                ? "Šta nas čeka u džematu i šta je bilo."
                : "Pregled svih događaja, obavijesti, hutbi, sergija, smrtovnica i priča."}
            </p>
          </div>

          <PostFilter active={activeType} destination="archive" />
        </section>

        <ArchiveList {...loaderData} />
      </PageMain>
    </>
  );
}

function ArchiveList(archive: Route.ComponentProps["loaderData"]) {
  if (archive.activeType === "dogadjaj") {
    if (archive.upcoming.length + archive.past.length > 0) return <EventList {...archive} />;
  } else if (archive.posts.length > 0) {
    return <PostList {...archive} />;
  }

  return <NothingFound activeType={archive.activeType} />;
}

type PostListProps = {
  activeType: PostTypeValue | "all";
  posts: PostCardData[];
  pagination: LoadMorePaginationState;
};

function PostList({ activeType, posts, pagination }: PostListProps) {
  return (
    <>
      <section
        aria-label="Lista objava"
        className="grid gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3"
      >
        {posts.map((post, index) => (
          <PostCard key={post.slug} post={post} priority={index === 0 && !!post.thumbnailId} />
        ))}
      </section>

      {pagination.hasNextPage ? (
        <div className="mt-6 flex justify-center sm:mt-8">
          <Button asChild size="lg" className="rounded-full px-6 shadow-sm">
            <Link
              to={postsArchiveHref({ page: pagination.page + 1, activeType })}
              preventScrollReset
              prefetch="intent"
            >
              Učitaj više
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : null}
    </>
  );
}

function NothingFound({ activeType }: { activeType: PostTypeValue | "all" }) {
  const softFadeMotion = useEntranceMotion(softFade, useSuppressPublicRouteMotion());

  return (
    <motion.div {...softFadeMotion}>
      <NoPosts
        activeType={activeType}
        action={
          <Button asChild variant="outline" className="min-h-11">
            <Link to={href("/objave")}>Sve objave</Link>
          </Button>
        }
      />
    </motion.div>
  );
}
