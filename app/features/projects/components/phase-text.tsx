import { phaseText } from "#app/features/projects/project-progress";
import type { PhaseStatus } from "#app/features/projects/project-status";
import { cn } from "#app/lib/cn";

/** Status and date in one line, so every phase reads the same with or without a date. */
export function PhaseText({ phase }: { phase: { status: PhaseStatus; endsOn: Date | null } }) {
  return (
    <p
      className={cn(
        "text-sm",
        phase.status === "active" ? "text-gold-foreground font-medium" : "text-muted-foreground",
      )}
    >
      {phaseText(phase)}
    </p>
  );
}
