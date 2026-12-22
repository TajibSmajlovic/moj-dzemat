import { Check, Hammer } from "lucide-react";

import type { PhaseStatus } from "#app/features/projects/project-status";
import { cn } from "#app/lib/cn";

const MARKER_CLASS: Record<PhaseStatus, string> = {
  planned: "bg-muted text-muted-foreground",
  active: "bg-card text-gold-foreground border-secondary border-2",
  completed: "bg-primary text-primary-foreground",
};

type PhaseMarkerProps = {
  status: PhaseStatus;
  /** Its place in the order, shown until work starts. */
  position: number;
};

/** The text of the phase says the same in words. */
export function PhaseMarker({ status, position }: PhaseMarkerProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
        MARKER_CLASS[status],
      )}
    >
      {status === "planned" ? position : null}
      {status === "completed" ? <Check className="h-4 w-4" /> : null}
      {status === "active" ? <Hammer className="h-4 w-4" /> : null}
    </span>
  );
}
