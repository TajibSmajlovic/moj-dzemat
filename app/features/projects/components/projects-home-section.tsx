import { SectionHeader, SectionLink } from "#app/components/section-header";
import { ProjectCard } from "#app/features/projects/components/project-card";
import { projectsHref } from "#app/features/projects/project-routes";
import type { ProjectCardData } from "#app/features/projects/public-projects.server";
import { cn } from "#app/lib/cn";

export function ProjectsHomeSection({ projects }: { projects: ProjectCardData[] }) {
  if (projects.length === 0) return null;

  const alone = projects.length === 1;

  return (
    <section aria-labelledby="home-projects-heading" className="mt-10 sm:mt-14">
      <SectionHeader id="home-projects-heading" title="Projekti">
        <SectionLink to={projectsHref()}>Svi projekti</SectionLink>
      </SectionHeader>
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
