import { href, Link } from "react-router";

import { MessageCircleQuestion, Pencil } from "lucide-react";

import { PageMain } from "#app/components/layout/page-main";
import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { BreadcrumbListJsonLd } from "#app/components/seo/breadcrumb-list-json-ld";
import { ShareButton } from "#app/components/share-button";
import { BackLink } from "#app/components/ui/back-link";
import { Button } from "#app/components/ui/button";
import { GuideArticle } from "#app/features/guides/components/guide-article";
import { adminGuideHref, guideHref } from "#app/features/guides/guide-routes";
import { getPublicGuide } from "#app/features/guides/guides.server";
import { askQuestionHref } from "#app/features/qa/qa-routes";
import { formatPageTitle } from "#app/lib/branding";
import { invariantResponse } from "#app/lib/invariant";
import {
  ROBOTS_MAX_IMAGE_PREVIEW_LARGE,
  buildPublicPageMeta,
  DEFAULT_SOCIAL_IMAGE,
  getDefaultSocialImageUrl,
} from "#app/lib/seo";
import { absoluteUrl } from "#app/lib/url";
import { env } from "#app/server/env.server";

import type { Route } from "./+types/_public.vodic.$slug";

export async function loader({ params }: Route.LoaderArgs) {
  const guide = await getPublicGuide(params.slug);

  invariantResponse(guide, "Uputa nije pronađena.", { status: 404 });

  return { guide, siteUrl: env().APP_URL };
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [{ title: formatPageTitle("Uputa nije pronađena") }];

  const { guide, siteUrl } = loaderData;

  return buildPublicPageMeta({
    title: formatPageTitle(guide.title),
    socialTitle: guide.title,
    description: guide.summary,
    canonical: absoluteUrl(siteUrl, guideHref(guide.slug)),
    imageUrl: getDefaultSocialImageUrl(siteUrl),
    imageAlt: DEFAULT_SOCIAL_IMAGE.alt,
    ogType: "article",
    robots: ROBOTS_MAX_IMAGE_PREVIEW_LARGE,
  });
}

export default function GuidePage({ loaderData, matches }: Route.ComponentProps) {
  const { guide, siteUrl } = loaderData;
  const { isAdminLoggedIn } = matches[1].loaderData;

  return (
    <PageMain className="max-w-3xl py-4 sm:py-6">
      <div className="mb-4 flex items-center justify-between gap-2 sm:mb-6">
        <BackLink to={href("/vodic")} label="Vodič" className="min-h-11" />
        <div className="flex flex-wrap items-center gap-2">
          {isAdminLoggedIn ? (
            <Button variant="outline" size="sm" className="gap-2" asChild>
              <Link to={adminGuideHref(guide.id)}>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Uredi
              </Link>
            </Button>
          ) : null}
          <ShareButton />
        </div>
      </div>

      <GuideArticle guide={guide} />

      <section className="border-border/60 mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-6">
        <p className="text-muted-foreground text-sm">Niste našli odgovor?</p>
        <Button asChild variant="outline" className="min-h-11">
          <Link to={askQuestionHref()} prefetch="intent">
            <MessageCircleQuestion className="size-4" aria-hidden="true" />
            Postavi pitanje
          </Link>
        </Button>
      </section>

      <BreadcrumbListJsonLd
        items={[
          { name: "Početna", url: absoluteUrl(siteUrl, href("/")) },
          { name: "Vodič", url: absoluteUrl(siteUrl, href("/vodic")) },
          { name: guide.title, url: absoluteUrl(siteUrl, guideHref(guide.slug)) },
        ]}
      />
    </PageMain>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return (
    <PageMain className="max-w-3xl py-4 sm:py-6">
      <SegmentErrorBoundary error={error} backTo={href("/vodic")} backLabel="Pregled vodiča" />
    </PageMain>
  );
}
