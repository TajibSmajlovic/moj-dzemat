import { href, Link } from "react-router";

import { Pencil } from "lucide-react";

import { PageMain } from "#app/components/layout/page-main";
import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { BreadcrumbListJsonLd } from "#app/components/seo/breadcrumb-list-json-ld";
import { ShareButton } from "#app/components/share-button";
import { BackButton } from "#app/components/ui/back-link";
import { Button } from "#app/components/ui/button";
import { publicBankAccount } from "#app/features/contact/contact";
import { getCommunityInfo } from "#app/features/contact/contact.server";
import { PostDetailArticle } from "#app/features/posts/components/post-detail-article";
import { eventLine } from "#app/features/posts/post-event";
import { datesAndSignupsSelect, toPostEventViews } from "#app/features/posts/post-events.server";
import { runningHighlight } from "#app/features/posts/post-highlight";
import { adminRecordHref, postHref } from "#app/features/posts/post-routes";
import { buildPostPageMeta } from "#app/features/posts/post-seo";
import { PostProjectPanel } from "#app/features/projects/components/post-project-panel";
import { getPostProject } from "#app/features/projects/public-projects.server";
import { PostSnapshotCapture } from "#app/features/pwa/post-snapshot-capture";
import { NotificationOffer } from "#app/features/web-push/components/notification-offer";
import { formatPageTitle } from "#app/lib/branding";
import { invariantResponse } from "#app/lib/invariant";
import { absoluteUrl } from "#app/lib/url";
import { prisma } from "#app/server/db.server";
import { env } from "#app/server/env.server";

import type { Route } from "./+types/_public.objave.$slug";

export async function loader({ params }: Route.LoaderArgs) {
  const record = await prisma.post.findFirst({
    where: { slug: params.slug, status: "published" },
    select: {
      id: true,
      slug: true,
      title: true,
      body: true,
      type: true,
      publishedAt: true,
      updatedAt: true,
      pinned: true,
      pinnedUntil: true,
      projectId: true,
      images: {
        orderBy: { position: "asc" },
        select: { id: true, altText: true, width: true, height: true },
      },
      videos: {
        orderBy: { position: "asc" },
        select: { id: true, providerId: true },
      },
      ...datesAndSignupsSelect,
    },
  });

  invariantResponse(record, "Objava nije pronađena.", { status: 404 });

  // The page must not carry how many people come unless the list is public.
  const { pinned, pinnedUntil, projectId, signups: _, ...post } = record;
  const siteUrl = env().APP_URL;
  const { events, signup } = toPostEventViews({ post: record, isPublic: true, siteUrl });

  return {
    post: {
      ...post,
      pinned: runningHighlight(pinned, pinnedUntil) !== null,
      events,
      signup,
      eventLines: events.map((event) => eventLine(event)),
    },
    project: await getPostProject(
      { projectId, type: post.type },
      publicBankAccount(await getCommunityInfo()),
    ),
    siteUrl,
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) {
    return [{ title: formatPageTitle("Objava nije pronađena") }];
  }

  const { post, siteUrl } = loaderData;

  return buildPostPageMeta({ post, siteUrl });
}

export default function PostDetailPage({ loaderData, matches }: Route.ComponentProps) {
  const { post, project, siteUrl } = loaderData;
  const { isAdminLoggedIn } = matches[1].loaderData;

  return (
    <PageMain className="max-w-3xl py-3 sm:py-6">
      <PostSnapshotCapture post={post} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <BackButton fallback={href("/")} label="Nazad na listu" />

        <div className="flex items-center gap-2">
          {isAdminLoggedIn ? (
            <Button variant="outline" size="sm" className="gap-2" asChild>
              <Link to={adminRecordHref(post)}>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Uredi
              </Link>
            </Button>
          ) : null}

          <ShareButton />
        </div>
      </div>

      <PostDetailArticle
        post={post}
        siteUrl={siteUrl}
        showPinnedBadge={isAdminLoggedIn}
        showStructuredData
        reminderOffer={<NotificationOffer category="reminders" label="Podsjeti me" />}
      />

      {post.type === "smrtovnica" ? (
        <div className="mt-8 flex justify-center empty:hidden">
          <NotificationOffer category="obituaries" label="Javi mi za smrtovnice" />
        </div>
      ) : null}

      {project ? <PostProjectPanel project={project} /> : null}

      <BreadcrumbListJsonLd
        items={[
          { name: "Početna", url: absoluteUrl(siteUrl, href("/")) },
          { name: "Objave", url: absoluteUrl(siteUrl, href("/objave")) },
          { name: post.title, url: absoluteUrl(siteUrl, postHref(post.slug)) },
        ]}
      />
    </PageMain>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return (
    <PageMain className="max-w-3xl py-3 sm:py-6">
      <SegmentErrorBoundary
        error={error}
        backTo={href("/objave")}
        backLabel="Pregled svih objava"
      />
    </PageMain>
  );
}
