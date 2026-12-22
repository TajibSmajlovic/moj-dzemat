import type { ReactNode } from "react";

import { Badge } from "#app/components/ui/badge";

/** Whether visitors see something, in words that say where. */
export function VisibilityBadge({ visible, children }: { visible: boolean; children: ReactNode }) {
  return (
    <Badge className={visible ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}>
      {children}
    </Badge>
  );
}
