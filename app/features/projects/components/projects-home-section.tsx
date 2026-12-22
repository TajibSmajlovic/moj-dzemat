import { ArrowRight } from "lucide-react";

import { ProjectCard } from "#app/features/projects/components/project-card";
import { projectsHref } from "#app/features/projects/project-routes";
import type { ProjectCardData } from "#app/features/projects/public-projects.server";
import { cn } from "#app/lib/cn";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

export function ProjectsHomeSection({ projects }: { projects: ProjectCardData[] }) {
  if (projects.length === 0) return null;

  const alone = projects.length === 1;

  return (
    <section aria-labelledby="home-projects-heading" className="mt-10 sm:mt-14">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2
          id="home-projects-heading"
          className="font-display text-foreground text-lg font-semibold sm:text-xl"
        >
          Projekti
        </h2>
        <PublicTransitionLink
          to={projectsHref()}
          prefetch="intent"
          className="text-primary hover:text-primary/80 inline-flex min-h-11 items-center gap-1 text-sm font-medium"
        >
          Svi projekti
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </PublicTransitionLink>
      </div>
      <ul className={cn("grid gap-3 sm:gap-4", !alone && "sm:grid-cols-2 lg:grid-cols-3")}>
        {projects.map((project) => (
          <li key={project.slug} className="min-w-0">
            <ProjectCard project={project} compact wide={alone} />
          </li>
        ))}
      </ul>
    </section>
  );
}
