import { href, Link } from "react-router";

import { DraftingCompass } from "lucide-react";

import { EmptyState } from "#app/components/empty-state";
import { PageMain } from "#app/components/layout/page-main";
import { BreadcrumbListJsonLd } from "#app/components/seo/breadcrumb-list-json-ld";
import { Button } from "#app/components/ui/button";
import { ProjectCard } from "#app/features/projects/components/project-card";
import { ProjectFilter } from "#app/features/projects/components/project-filter";
import { projectFilterParam, projectsHref } from "#app/features/projects/project-routes";
import {
  parseProjectFilter,
  type ProjectFilter as Filter,
} from "#app/features/projects/project-status";
import { getPublicProjectCards } from "#app/features/projects/public-projects.server";
import { formatPageTitle } from "#app/lib/branding";
import { getRootSiteUrl, useRootSiteUrl } from "#app/lib/root-loader-data";
import {
  ROBOTS_MAX_IMAGE_PREVIEW_LARGE,
  ROBOTS_NOINDEX_FOLLOW,
  buildPublicPageMeta,
  DEFAULT_SOCIAL_IMAGE,
  getDefaultSocialImageUrl,
} from "#app/lib/seo";
import { absoluteUrl } from "#app/lib/url";

import type { Route } from "./+types/_public.projekti._index";

const DESCRIPTION = "Šta je urađeno, šta slijedi i kako možete pomoći u projektima džemata.";

export function meta({ loaderData, matches }: Route.MetaArgs) {
  const siteUrl = getRootSiteUrl(matches);
  const isFiltered = loaderData !== undefined && loaderData.filter !== "svi";

  return buildPublicPageMeta({
    title: formatPageTitle("Projekti"),
    description: DESCRIPTION,
    canonical: siteUrl ? absoluteUrl(siteUrl, projectsHref()) : projectsHref(),
    imageUrl: getDefaultSocialImageUrl(siteUrl),
    imageAlt: DEFAULT_SOCIAL_IMAGE.alt,
    robots: isFiltered
      ? `${ROBOTS_NOINDEX_FOLLOW},${ROBOTS_MAX_IMAGE_PREVIEW_LARGE}`
      : ROBOTS_MAX_IMAGE_PREVIEW_LARGE,
  });
}

export async function loader({ url }: Route.LoaderArgs) {
  const filter = parseProjectFilter(projectFilterParam(url));

  return { filter, projects: await getPublicProjectCards(filter) };
}

export default function ProjectsPage({ loaderData }: Route.ComponentProps) {
  const { filter, projects } = loaderData;
  const siteUrl = useRootSiteUrl();
  const firstCover = projects.findIndex(({ coverSrc }) => coverSrc !== null);

  return (
    <PageMain>
      {siteUrl ? (
        <BreadcrumbListJsonLd
          items={[
            { name: "Početna", url: absoluteUrl(siteUrl, href("/")) },
            { name: "Projekti", url: absoluteUrl(siteUrl, projectsHref()) },
          ]}
        />
      ) : null}

      <div className="mb-6 space-y-3 sm:mb-8 sm:space-y-4">
        <div className="space-y-1">
          <h1 className="font-display text-foreground text-2xl font-semibold text-balance sm:text-3xl">
            Projekti
          </h1>
          <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed sm:text-base">
            {DESCRIPTION}
          </p>
        </div>
        {filter === "svi" && projects.length === 0 ? null : <ProjectFilter active={filter} />}
      </div>

      {projects.length > 0 ? (
        <section aria-label="Lista projekata">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project, index) => (
              <li key={project.slug} className="min-w-0">
                <ProjectCard project={project} priority={index === firstCover} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <NoProjects filter={filter} />
      )}
    </PageMain>
  );
}

const NO_PROJECTS: Record<Filter, { heading: string; description: string }> = {
  svi: {
    heading: "Još nema objavljenih projekata",
    description:
      "Kad džemat pokrene projekat, ovdje ćete pratiti dokle su radovi stigli i kako možete pomoći.",
  },
  aktivni: {
    heading: "Trenutno nema aktivnih projekata",
    description: "Pogledajte šta je džemat već završio.",
  },
  zavrseni: {
    heading: "Još nema završenih projekata",
    description: "Pogledajte projekte na kojima džemat trenutno radi.",
  },
};

function NoProjects({ filter }: { filter: Filter }) {
  return (
    <EmptyState
      icon={DraftingCompass}
      {...NO_PROJECTS[filter]}
      action={
        <Button asChild variant="outline" className="min-h-11">
          {filter === "svi" ? (
            <Link to={href("/objave")}>Pogledaj objave</Link>
          ) : (
            <Link to={projectsHref()}>Svi projekti</Link>
          )}
        </Button>
      }
    />
  );
}
