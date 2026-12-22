import { Eye, EyeOff, PencilLine } from "lucide-react";

import { cn } from "#app/lib/cn";

const VISIBILITY = {
  draft: { label: "Nacrt", Icon: PencilLine },
  published: { label: "Objavljeno", Icon: Eye },
  hidden: { label: "Sakriveno", Icon: EyeOff },
};

/** Plain text, so beside a status badge the two do not read as one kind of label. */
export function VisibilityNote({ visibility }: { visibility: keyof typeof VISIBILITY }) {
  const { label, Icon } = VISIBILITY[visibility];

  return (
    <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs font-medium">
      <Icon
        className={cn("h-3.5 w-3.5", visibility === "published" && "text-primary")}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}
