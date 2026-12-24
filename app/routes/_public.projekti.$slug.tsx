import { href, Link } from "react-router";

import { Pencil } from "lucide-react";

import { PageMain } from "#app/components/layout/page-main";
import { ProjectPage } from "#app/components/layout/project-page";
import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { BreadcrumbListJsonLd } from "#app/components/seo/breadcrumb-list-json-ld";
import { ShareButton } from "#app/components/share-button";
import { BackButton } from "#app/components/ui/back-link";
import { Button } from "#app/components/ui/button";
import { publicBankAccount } from "#app/features/contact/contact";
import { getCommunityInfo } from "#app/features/contact/contact.server";
import { getProjectPosts } from "#app/features/posts/public-posts.server";
import { adminProjectHref, projectHref, projectsHref } from "#app/features/projects/project-routes";
import { buildProjectPageMeta } from "#app/features/projects/project-seo";
import { getPublicProject } from "#app/features/projects/public-projects.server";
import { NotificationOffer } from "#app/features/web-push/components/notification-offer";
import { formatPageTitle } from "#app/lib/branding";
import { invariantResponse } from "#app/lib/invariant";
import { absoluteUrl } from "#app/lib/url";
import { env } from "#app/server/env.server";

import type { Route } from "./+types/_public.projekti.$slug";

export async function loader({ params }: Route.LoaderArgs) {
  const project = await getPublicProject(params.slug, publicBankAccount(await getCommunityInfo()));

  invariantResponse(project, "Projekat nije pronađen.", { status: 404 });

  return { project, posts: await getProjectPosts(project.id), siteUrl: env().APP_URL };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return loaderData
    ? buildProjectPageMeta(loaderData.project, loaderData.siteUrl)
    : [{ title: formatPageTitle("Projekat nije pronađen") }];
}

export default function ProjectDetailPage({ loaderData, matches }: Route.ComponentProps) {
  const { project, posts, siteUrl } = loaderData;
  const { isAdminLoggedIn } = matches[1].loaderData;

  return (
    <PageMain className="max-w-3xl py-3 sm:py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <BackButton fallback={projectsHref()} label="Nazad na projekte" />
        <div className="flex items-center gap-2">
          {isAdminLoggedIn ? (
            <Button variant="outline" size="sm" className="gap-2" asChild>
              <Link to={adminProjectHref(project.id)}>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Uredi
              </Link>
            </Button>
          ) : null}
          <ShareButton />
        </div>
      </div>

      <ProjectPage
        project={project}
        posts={posts}
        newsAction={<NotificationOffer category="news" label="Javi mi za novosti" />}
      />

      <BreadcrumbListJsonLd
        items={[
          { name: "Početna", url: absoluteUrl(siteUrl, href("/")) },
          { name: "Projekti", url: absoluteUrl(siteUrl, projectsHref()) },
          { name: project.name, url: absoluteUrl(siteUrl, projectHref(project.slug)) },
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
        backTo={projectsHref()}
        backLabel="Pregled svih projekata"
      />
    </PageMain>
  );
}
