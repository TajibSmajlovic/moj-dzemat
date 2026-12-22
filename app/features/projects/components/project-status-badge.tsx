import { CircleCheck, CirclePause, ClipboardList, Hammer, type LucideIcon } from "lucide-react";

import { Badge } from "#app/components/ui/badge";
import { PROJECT_STATUS_LABEL, type ProjectStatus } from "#app/features/projects/project-status";
import { cn } from "#app/lib/cn";

export const PROJECT_STATUS_ICON: Record<ProjectStatus, LucideIcon> = {
  preparing: ClipboardList,
  active: Hammer,
  paused: CirclePause,
  completed: CircleCheck,
};

/** Gold is under way and green is done, for projects and their phases alike. */
export const PROJECT_STATUS_STYLE: Record<ProjectStatus, string> = {
  preparing: "bg-muted text-muted-foreground ring-border ring-1 ring-inset",
  active: "bg-secondary/15 text-gold-foreground",
  paused: "bg-muted text-muted-foreground ring-border ring-1 ring-inset",
  completed: "bg-primary/10 text-primary",
};

export function ProjectStatusBadge({
  status,
  className,
}: {
  status: ProjectStatus;
  className?: string;
}) {
  const Icon = PROJECT_STATUS_ICON[status];

  return (
    <Badge className={cn(PROJECT_STATUS_STYLE[status], className)}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {PROJECT_STATUS_LABEL[status]}
    </Badge>
  );
}
