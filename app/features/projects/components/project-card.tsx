import { ArrowRight } from "lucide-react";

import { ProgressBar } from "#app/features/projects/components/funding-summary";
import { ProjectStatusBadge } from "#app/features/projects/components/project-status-badge";
import { formatKm, goalProgress } from "#app/features/projects/project-money";
import type { ConfirmedFunding } from "#app/features/projects/project-progress";
import { projectHref, projectImageHref } from "#app/features/projects/project-routes";
import type { ProjectCardData } from "#app/features/projects/public-projects.server";
import { cn } from "#app/lib/cn";
import { formatDateLong } from "#app/lib/date";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

export function ProjectCard({
  project,
  priority = false,
  wide = false,
}: {
  project: ProjectCardData;
  /** The first visible photo of the page. */
  priority?: boolean;
  /** Photo beside the text from tablet width, for a project that stands alone. */
  wide?: boolean;
}) {
  return (
    <article
      className={cn(
        "group border-border bg-card relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border shadow-sm transition-shadow hover:shadow-md motion-reduce:transition-none",
        wide && "sm:flex-row",
      )}
    >
      {project.coverId ? (
        <img
          src={projectImageHref(project.coverId)}
          alt=""
          width={756}
          height={425}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          className={cn("bg-muted aspect-video w-full object-cover", wide && "sm:w-1/2")}
        />
      ) : null}

      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <ProjectStatusBadge status={project.status} className="self-start" />
        <h3 className="font-display group-hover:text-primary text-foreground text-lg leading-snug font-semibold text-balance wrap-anywhere transition-colors">
          <PublicTransitionLink
            to={projectHref(project.slug)}
            prefetch="intent"
            state={{ fromList: true }}
            className="focus-visible:after:ring-ring after:absolute after:inset-0 after:z-10 after:rounded-xl focus:outline-none focus-visible:after:ring-2"
          >
            {project.name}
          </PublicTransitionLink>
        </h3>
        <p className="text-muted-foreground text-sm leading-relaxed wrap-anywhere">
          {project.summary}
        </p>

        {project.funding ? <CardFunding funding={project.funding} /> : null}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
          <span className="text-muted-foreground text-xs">
            {project.lastNewsOn ? `Zadnja novost: ${formatDateLong(project.lastNewsOn)}` : null}
          </span>
          <span className="text-primary inline-flex items-center gap-1 font-medium">
            Pogledaj projekat
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
      </div>
    </article>
  );
}

function CardFunding({ funding: { raised, goal } }: { funding: ConfirmedFunding }) {
  if (!goal) {
    return (
      <p className="text-sm">
        Prikupljeno <strong className="tabular-nums">{formatKm(raised)}</strong>
      </p>
    );
  }

  const progress = goalProgress(raised, goal);

  return (
    <div className="space-y-1.5">
      <ProgressBar percent={progress.barPercent} className="h-2" />
      <p className="flex flex-wrap justify-between gap-x-3 text-sm tabular-nums">
        <span>
          <strong>{formatKm(raised)}</strong> od {formatKm(goal)}
        </span>
        <span className="font-semibold">{progress.label}</span>
      </p>
    </div>
  );
}
