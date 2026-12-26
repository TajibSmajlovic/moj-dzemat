import { ArrowRight } from "lucide-react";

import { ContributionPanel } from "#app/features/projects/components/contribution-panel";
import type { ContributionMethod } from "#app/features/projects/project-contributions";
import { projectHref } from "#app/features/projects/project-routes";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

/**
   Shown under a linked post, beside its text and never inside it. The
   offline copy of a post keeps only the text, so payment details do not
   end up on visitors' devices.
 */
export function PostProjectPanel({
  project,
}: {
  project: { name: string; slug: string; contributions: ContributionMethod[] };
}) {
  return (
    <div className="mt-10 space-y-6">
      {project.contributions.length > 0 ? (
        <ContributionPanel methods={project.contributions} />
      ) : null}
      <PublicTransitionLink
        to={projectHref(project.slug)}
        prefetch="viewport"
        className="border-border bg-card hover:bg-accent/60 focus-visible:ring-ring flex min-h-14 items-center justify-between gap-4 rounded-2xl border px-5 py-4 shadow-sm transition-colors focus:outline-none focus-visible:ring-2"
      >
        <span className="min-w-0">
          <span className="text-muted-foreground block text-xs font-medium">Dio projekta</span>
          <span className="text-foreground font-semibold wrap-anywhere">{project.name}</span>
        </span>
        <ArrowRight className="text-primary h-5 w-5 shrink-0" aria-hidden="true" />
      </PublicTransitionLink>
    </div>
  );
}
