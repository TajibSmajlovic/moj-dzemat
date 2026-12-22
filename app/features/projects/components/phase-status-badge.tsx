import { CircleCheck, CircleDashed, Hammer, type LucideIcon } from "lucide-react";

import { Badge } from "#app/components/ui/badge";
import { PHASE_STATUS_LABEL, type PhaseStatus } from "#app/features/projects/project-status";

const PHASE_ICON: Record<PhaseStatus, LucideIcon> = {
  planned: CircleDashed,
  active: Hammer,
  completed: CircleCheck,
};

const PHASE_STYLE: Record<PhaseStatus, string> = {
  planned: "bg-muted text-muted-foreground ring-border ring-1 ring-inset",
  active: "bg-secondary/15 text-gold-foreground",
  completed: "bg-primary/10 text-primary",
};

export function PhaseStatusBadge({ status }: { status: PhaseStatus }) {
  const Icon = PHASE_ICON[status];

  return (
    <Badge className={PHASE_STYLE[status]}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {PHASE_STATUS_LABEL[status]}
    </Badge>
  );
}
