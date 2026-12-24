import { href } from "react-router";

import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";

import { DzematLocationSection } from "#app/components/layout/dzemat-location-section";
import { PageMain } from "#app/components/layout/page-main";
import { HomeStructuredData } from "#app/components/seo/home-structured-data";
import { Button } from "#app/components/ui/button";
import { ContactHomeTeaser } from "#app/features/contact/components/contact-home-teaser";
import { getPublicCommunityInfo } from "#app/features/contact/contact.server";
import { GuidesHomeSection } from "#app/features/guides/components/guides-home-section";
import { getPublicGuides } from "#app/features/guides/guides.server";
import { UpcomingHomeSection } from "#app/features/important-dates/components/upcoming-home-section";
import { getUpcomingImportantDates } from "#app/features/important-dates/important-dates.server";
import { upcomingEntries, type UpcomingEntry } from "#app/features/important-dates/upcoming";
import { FeaturedPosts } from "#app/features/posts/components/featured-posts";
import { NoPosts } from "#app/features/posts/components/no-posts";
import { PostCard } from "#app/features/posts/components/post-card";
import { PostFilter } from "#app/features/posts/components/post-filter";
import { eventDayPosition, eventTimeLabel } from "#app/features/posts/post-event";
import { eventCalendarLinks } from "#app/features/posts/post-event-calendar";
import { getUpcomingPosts, type UpcomingPost } from "#app/features/posts/post-events.server";
import { postHref, postsArchiveHref } from "#app/features/posts/post-routes";
import { formatLatestPostsTitle } from "#app/features/posts/post-type";
import {
  countPublicPosts,
  getActivePostType,
  getFeaturedPostCards,
  getPublicPostCards,
  HOME_POST_LIMIT,
} from "#app/features/posts/public-posts.server";
import { PrayerTimesStrip } from "#app/features/prayer-times/components/prayer-times-strip";
import { shownPrayers } from "#app/features/prayer-times/prayer-times";
import { getPrayerTimes } from "#app/features/prayer-times/prayer-times.server";
import { ProjectsHomeSection } from "#app/features/projects/components/projects-home-section";
import { getHomeProjectCards } from "#app/features/projects/public-projects.server";
import { LatestAnswers } from "#app/features/qa/components/latest-answers";
import { QaHomePreview } from "#app/features/qa/components/qa-home-preview";
import { getPublicAnsweredQuestions, QA_HOME_PREVIEW_LIMIT } from "#app/features/qa/qa.server";
import { NotificationOffer } from "#app/features/web-push/components/notification-offer";
import { SITE_DESCRIPTION, SITE_NAME } from "#app/lib/branding";
import { getTodayYmd, upcomingWindow } from "#app/lib/date";
import { DZEMAT_LOCATION } from "#app/lib/maps";
import { softFade, useEntranceMotion } from "#app/lib/motion";
import { getRootSiteUrl, useRootSiteUrl } from "#app/lib/root-loader-data";
import {
  ROBOTS_MAX_IMAGE_PREVIEW_LARGE,
  ROBOTS_NOINDEX_FOLLOW,
  buildPublicPageMeta,
  DEFAULT_SOCIAL_IMAGE,
  getDefaultSocialImageUrl,
} from "#app/lib/seo";
import { absoluteUrl } from "#app/lib/url";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";
import { useSuppressPublicRouteMotion } from "#app/platform/view-transitions/public-view-transition-provider";
import { env } from "#app/server/env.server";

import type { Route } from "./+types/_public._index";

export function meta({ loaderData, matches }: Route.MetaArgs) {
  const siteUrl = getRootSiteUrl(matches);
  const canonical = siteUrl ? absoluteUrl(siteUrl, href("/")) : href("/");
  const isFiltered = loaderData?.activeType && loaderData.activeType !== "all";

  return buildPublicPageMeta({
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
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

  const featuredPromise = getFeaturedPostCards();
  const postsPromise = getPublicPostCards({ activeType, take: HOME_POST_LIMIT });
  const qaPreviewPromise = getPublicAnsweredQuestions({ take: QA_HOME_PREVIEW_LIMIT });
  const todayYmd = getTodayYmd();
  const nextYear = upcomingWindow(todayYmd);
  const importantDatesPromise = getUpcomingImportantDates(nextYear);
  const upcomingPostsPromise = getUpcomingPosts(nextYear);
  const eventCountPromise = countPublicPosts({ activeType: "dogadjaj" });
  const selectedId = url.searchParams.get("datum");
  const selectedDay = url.searchParams.get("dan");
  const communityInfoPromise = getPublicCommunityInfo();
  const projectsPromise = getHomeProjectCards();
  const guidesPromise = getPublicGuides();
  const prayerTimesPromise = getPrayerTimes();

  const [
    featured,
    posts,
    qaPreview,
    importantDates,
    upcomingPosts,
    eventCount,
    communityInfo,
    projects,
    guides,
    prayerTimes,
  ] = await Promise.all([
    featuredPromise,
    postsPromise,
    qaPreviewPromise,
    importantDatesPromise,
    upcomingPostsPromise,
    eventCountPromise,
    communityInfoPromise,
    projectsPromise,
    guidesPromise,
    prayerTimesPromise,
  ]);
  const siteUrl = env().APP_URL;

  return {
    selectedId,
    selectedDay,
    todayYmd,
    featured,
    posts,
    qaPreview,
    upcoming: upcomingEntries(
      importantDates,
      upcomingPosts.map((post) => toUpcomingEntry(post, siteUrl)),
    ),
    hasEvents: eventCount > 0,
    communityInfo,
    projects,
    guides,
    prayers: shownPrayers(prayerTimes, todayYmd),
    activeType,
  };
}

function toUpcomingEntry(
  { next, later, signupHref, ...post }: UpcomingPost,
  siteUrl: string,
): UpcomingEntry {
  return {
    key: post.id,
    day: next.day,
    dayPosition: eventDayPosition(next.time),
    title: post.title,
    description: null,
    timeLabel: eventTimeLabel(next.time),
    location: next.location,
    laterDays: later.map(({ day }) => day),
    announcement: {
      href: postHref(post.slug),
      signupHref,
      calendar: eventCalendarLinks({ event: next, post, siteUrl }),
    },
  };
}

export default function HomePage({ loaderData }: Route.ComponentProps) {
  const {
    posts,
    featured,
    projects,
    guides,
    prayers,
    qaPreview,
    upcoming,
    todayYmd,
    communityInfo,
    activeType,
  } = loaderData;
  const siteUrl = useRootSiteUrl();
  const suppressRouteMotion = useSuppressPublicRouteMotion();
  const softFadeMotion = useEntranceMotion(softFade, suppressRouteMotion);
  const latestTitle = formatLatestPostsTitle(activeType);

  return (
    <>
      {siteUrl ? <HomeStructuredData siteUrl={siteUrl} /> : null}

      <PrayerTimesStrip prayers={prayers} />

      <PageMain className="pb-0 sm:pb-0">
        <h1 className="sr-only">{SITE_NAME}</h1>

        {featured.length > 0 ? <FeaturedPosts posts={featured} /> : null}

        <section className="mb-6 space-y-3 sm:mb-8 sm:space-y-4">
          <h2 className="font-display text-foreground text-lg font-semibold text-balance sm:text-xl">
            {latestTitle}
          </h2>
          <PostFilter active={activeType} />
        </section>

        {posts.length > 0 ? (
          <section
            aria-label="Lista objava"
            className="grid gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3"
          >
            {posts.map((post, index) => (
              <PostCard key={post.slug} post={post} priority={index === 0 && !!post.thumbnailId} />
            ))}
          </section>
        ) : (
          <motion.div {...softFadeMotion}>
            <NoPosts activeType={activeType} />
          </motion.div>
        )}

        {/* Without any post the archive would only repeat that there are none. */}
        {activeType === "all" && posts.length === 0 ? null : (
          <div className="mt-6 flex justify-center sm:mt-8">
            <Button
              asChild
              size="lg"
              className="h-auto min-h-10 max-w-full rounded-full px-6 text-balance whitespace-normal shadow-sm"
            >
              <PublicTransitionLink to={href("/objave")} prefetch="intent">
                Pogledaj sve objave
                <ArrowRight className="h-4 w-4" />
              </PublicTransitionLink>
            </Button>
          </div>
        )}

        <ProjectsHomeSection projects={projects} />

        <UpcomingHomeSection
          entries={upcoming}
          todayYmd={todayYmd}
          selectedId={loaderData.selectedId}
          selectedDay={loaderData.selectedDay}
          action={
            <div className="flex flex-wrap items-center gap-x-4">
              {loaderData.hasEvents ? (
                <PublicTransitionLink
                  to={postsArchiveHref({ activeType: "dogadjaj" })}
                  prefetch="intent"
                  className="text-primary hover:text-primary/80 inline-flex min-h-11 items-center gap-1 text-sm font-medium"
                >
                  Svi događaji
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </PublicTransitionLink>
              ) : null}
              <NotificationOffer category="reminders" label="Podsjeti me" />
            </div>
          }
        />

        {guides.length > 0 ? (
          <GuidesHomeSection guides={guides} answers={<LatestAnswers questions={qaPreview} />} />
        ) : (
          <QaHomePreview questions={qaPreview} />
        )}

        <ContactHomeTeaser info={communityInfo} />

        {DZEMAT_LOCATION ? <DzematLocationSection location={DZEMAT_LOCATION} /> : null}
      </PageMain>
    </>
  );
}
