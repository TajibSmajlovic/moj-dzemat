import { CircleCheck, CirclePause, ClipboardList, Hammer, type LucideIcon } from "lucide-react";

import { Badge } from "#app/components/ui/badge";
import { PROJECT_STATUS_LABEL, type ProjectStatus } from "#app/features/projects/project-status";
import { cn } from "#app/lib/cn";

const STATUS_ICON: Record<ProjectStatus, LucideIcon> = {
  preparing: ClipboardList,
  active: Hammer,
  paused: CirclePause,
  completed: CircleCheck,
};

const STATUS_STYLE: Record<ProjectStatus, string> = {
  preparing: "bg-secondary/15 text-gold-foreground",
  active: "bg-primary/10 text-primary",
  paused: "bg-muted text-muted-foreground ring-border ring-1 ring-inset",
  completed: "bg-primary text-primary-foreground",
};

export function ProjectStatusBadge({
  status,
  className,
}: {
  status: ProjectStatus;
  className?: string;
}) {
  const Icon = STATUS_ICON[status];

  return (
    <Badge className={cn(STATUS_STYLE[status], className)}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {PROJECT_STATUS_LABEL[status]}
    </Badge>
  );
}
