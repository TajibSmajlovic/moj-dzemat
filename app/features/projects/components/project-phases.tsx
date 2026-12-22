import { ShowMore } from "#app/components/ui/show-more";
import { PhaseMarker } from "#app/features/projects/components/phase-marker";
import { PhaseText } from "#app/features/projects/components/phase-text";
import { currentPhases } from "#app/features/projects/project-progress";
import type { ProjectPageData } from "#app/features/projects/public-projects.server";
import { cn } from "#app/lib/cn";

/** A shorter plan is quicker to read whole than to open. */
const WHOLE_PLAN_PHASES = 3;

type NumberedPhase = ProjectPageData["phases"][number] & { place: number };

/** Where the work stands. The whole plan opens in place of the current phases. */
export function ProjectPhases({ phases }: { phases: ProjectPageData["phases"] }) {
  const plan = phases.map((phase, index) => ({ ...phase, place: index + 1 }));

  return (
    <div className="group/phases border-border bg-card overflow-hidden rounded-2xl border shadow-sm">
      {plan.length <= WHOLE_PLAN_PHASES ? (
        <PhaseList phases={plan} line />
      ) : (
        <>
          <div className="group-has-open/phases:hidden">
            <PhaseList phases={currentPhases(plan)} />
          </div>
          <ShowMore label={`Sve faze (${plan.length})`}>
            <PhaseList phases={plan} line />
          </ShowMore>
        </>
      )}
    </div>
  );
}

/** The line joins neighbouring phases, so only the whole plan has it. */
function PhaseList({ phases, line = false }: { phases: NumberedPhase[]; line?: boolean }) {
  return (
    <ol className="p-4 sm:p-5">
      {phases.map((phase) => (
        <li key={phase.id} className="group/phase relative flex gap-4 pb-5 last:pb-0">
          {line ? (
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-8 bottom-0 left-[0.9375rem] w-0.5 group-last/phase:hidden",
                phase.status === "completed" ? "bg-primary" : "bg-border",
              )}
            />
          ) : null}
          <PhaseMarker status={phase.status} position={phase.place} />
          <div className="min-w-0 pt-1">
            <h3 className="text-foreground font-semibold wrap-anywhere">{phase.name}</h3>
            <PhaseText phase={phase} />
            {phase.description ? (
              <p className="text-foreground/85 mt-1.5 text-sm leading-6 wrap-anywhere whitespace-pre-line">
                {phase.description}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
