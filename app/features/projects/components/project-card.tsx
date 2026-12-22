import { ArrowRight } from "lucide-react";

import { ProgressBar } from "#app/features/projects/components/funding-summary";
import { ProjectCover } from "#app/features/projects/components/project-cover";
import { ProjectStatusBadge } from "#app/features/projects/components/project-status-badge";
import { formatAmount, formatKm, goalProgress } from "#app/features/projects/project-money";
import type { ConfirmedFunding } from "#app/features/projects/project-progress";
import { projectHref } from "#app/features/projects/project-routes";
import type { ProjectCardData } from "#app/features/projects/public-projects.server";
import { cn } from "#app/lib/cn";
import { formatDateLong } from "#app/lib/date";
import { MovingPhoto } from "#app/platform/view-transitions/moving-photo";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";
import { usePublicTransitionOf } from "#app/platform/view-transitions/public-view-transition-provider";

export function ProjectCard({
  project,
  priority = false,
  compact = false,
  wide = false,
}: {
  project: ProjectCardData;
  /** The first visible photo of the page. */
  priority?: boolean;
  /** A low row on phones, for projects between other content. */
  compact?: boolean;
  /** Photo beside the text from tablet width, for a project that stands alone. */
  wide?: boolean;
}) {
  const href = projectHref(project.slug);
  const src = project.coverSrc;
  const pageTransition = usePublicTransitionOf(href);
  // A low row shows a narrow strip of the cover, which would visibly stretch.
  // Transitions run only in the browser, so the server never asks for the width.
  const coverMoves = pageTransition !== null && !(compact && matchMedia("(width < 40rem)").matches);
  const cover = (
    <ProjectCover
      src={src}
      priority={priority}
      className={cn(
        // The card clips its photo, but not while the photo moves on its own.
        "rounded-t-[calc(var(--radius-xl)-1px)]",
        compact && "max-sm:aspect-auto max-sm:w-[28%] max-sm:shrink-0 max-sm:rounded-none",
        wide && "sm:w-1/2 sm:rounded-none sm:rounded-l-[calc(var(--radius-xl)-1px)]",
      )}
    />
  );

  return (
    <article
      className={cn(
        "group border-border bg-card relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border shadow-sm transition-shadow hover:shadow-md motion-reduce:transition-none",
        compact && "max-sm:flex-row",
        wide && "sm:flex-row",
      )}
    >
      {src ? (
        <MovingPhoto src={src} moves={coverMoves}>
          {cover}
        </MovingPhoto>
      ) : (
        cover
      )}

      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col gap-3 p-4 sm:p-5",
          compact && "max-sm:justify-center max-sm:gap-2 max-sm:p-3.5",
        )}
      >
        <ProjectStatusBadge status={project.status} className="self-start" />
        <h3 className="font-display group-hover:text-primary text-foreground text-lg leading-snug font-semibold text-balance wrap-anywhere transition-colors">
          <PublicTransitionLink
            to={href}
            prefetch="intent"
            state={{ fromList: true }}
            className="focus-visible:after:ring-ring after:absolute after:inset-0 after:z-10 after:rounded-xl focus:outline-none focus-visible:after:ring-2"
          >
            {project.name}
          </PublicTransitionLink>
        </h3>
        <p
          className={cn(
            "text-muted-foreground text-sm leading-relaxed wrap-anywhere",
            compact && "max-sm:hidden",
          )}
        >
          {project.summary}
        </p>

        {project.funding ? <CardFunding funding={project.funding} /> : null}

        <div className={cn("mt-auto space-y-2 pt-1", compact && "max-sm:hidden")}>
          {project.lastNewsOn ? (
            <p className="text-muted-foreground text-xs">
              Zadnja novost: {formatDateLong(project.lastNewsOn)}
            </p>
          ) : null}
          <p className="text-primary flex items-center gap-1 text-sm font-medium">
            Pogledaj projekat
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </p>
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
          <strong>{formatAmount(raised)}</strong> od {formatKm(goal)}
        </span>
        <span className="font-semibold">{progress.label}</span>
      </p>
    </div>
  );
}
