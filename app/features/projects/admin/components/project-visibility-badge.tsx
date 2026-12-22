import { Eye, EyeOff, PencilLine, type LucideIcon } from "lucide-react";

import { Badge } from "#app/components/ui/badge";
import { VISIBILITY_LABEL, type ProjectVisibility } from "#app/features/projects/project-status";
import { cn } from "#app/lib/cn";

const VISIBILITY_ICON: Record<ProjectVisibility, LucideIcon> = {
  draft: PencilLine,
  published: Eye,
  hidden: EyeOff,
};

export function ProjectVisibilityBadge({ visibility }: { visibility: ProjectVisibility }) {
  const Icon = VISIBILITY_ICON[visibility];

  return (
    <Badge
      className={cn(
        visibility === "published"
          ? "bg-primary/10 text-primary"
          : "bg-muted text-muted-foreground ring-border ring-1 ring-inset",
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {VISIBILITY_LABEL[visibility]}
    </Badge>
  );
}
