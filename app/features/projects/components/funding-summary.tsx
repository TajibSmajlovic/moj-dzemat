import { Target } from "lucide-react";

import { formatApproximateEur, formatKm, goalProgress } from "#app/features/projects/project-money";
import type { ConfirmedFunding } from "#app/features/projects/project-progress";
import type { ProjectFundraising } from "#app/features/projects/project-status";
import { cn } from "#app/lib/cn";
import { dateToYmd, formatYmdLong } from "#app/lib/date";

const COLLECTION_NOTE: Record<ProjectFundraising, string | null> = {
  none: null,
  active: null,
  paused: "Prikupljanje je trenutno obustavljeno.",
  ended: "Prikupljanje je završeno. Hvala svima koji su pomogli.",
};

export function FundingSummary({
  funding,
  fundraising,
}: {
  funding: ConfirmedFunding;
  fundraising: ProjectFundraising;
}) {
  const { raised, goal, asOf } = funding;
  const progress = goal ? goalProgress(raised, goal) : null;
  const note = COLLECTION_NOTE[fundraising];

  return (
    <section
      aria-labelledby="project-funding-heading"
      className="border-border bg-card rounded-2xl border p-5 shadow-sm sm:p-6"
    >
      <h2 id="project-funding-heading" className="text-muted-foreground text-sm font-medium">
        Prikupljeno
      </h2>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <span className="font-display text-foreground text-3xl font-semibold sm:text-4xl">
          {formatKm(raised)}
        </span>
        <span className="text-muted-foreground text-sm tabular-nums">
          {formatApproximateEur(raised)}
        </span>
      </p>

      {goal && progress ? (
        <div className="mt-4 space-y-2">
          <ProgressBar percent={progress.barPercent} />
          <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm tabular-nums">
            <span className="text-foreground font-semibold">{progress.label} cilja</span>
            <span className="text-muted-foreground">Cilj: {formatKm(goal)}</span>
          </p>
          {progress.reached ? (
            <p className="text-primary flex items-center gap-2 text-sm font-semibold">
              <Target className="h-4 w-4" aria-hidden="true" />
              Cilj je dostignut
            </p>
          ) : null}
        </div>
      ) : null}

      <p className="text-muted-foreground mt-3 text-sm">
        Stanje na dan {formatYmdLong(dateToYmd(asOf))}
      </p>
      {note ? <p className="text-foreground mt-2 text-sm font-medium">{note}</p> : null}
    </section>
  );
}

/** The percentage is always written beside the bar, so the bar itself is decoration. */
export function ProgressBar({ percent, className }: { percent: number; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("bg-muted ring-border/60 h-3 overflow-hidden rounded-full ring-1", className)}
    >
      <div className="bg-primary h-full rounded-full" style={{ width: `${percent}%` }} />
    </div>
  );
}
