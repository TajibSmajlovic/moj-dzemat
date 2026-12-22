import { Eye, EyeOff, PencilLine, type LucideIcon } from "lucide-react";

import { VISIBILITY_LABEL, type ProjectVisibility } from "#app/features/projects/project-status";
import { cn } from "#app/lib/cn";

const VISIBILITY_ICON: Record<ProjectVisibility, LucideIcon> = {
  draft: PencilLine,
  published: Eye,
  hidden: EyeOff,
};

/** Plain text beside the status badge, so the two do not read as one kind of label. */
export function ProjectVisibilityNote({ visibility }: { visibility: ProjectVisibility }) {
  const Icon = VISIBILITY_ICON[visibility];

  return (
    <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs font-medium">
      <Icon
        className={cn("h-3.5 w-3.5", visibility === "published" && "text-primary")}
        aria-hidden="true"
      />
      {VISIBILITY_LABEL[visibility]}
    </span>
  );
}
