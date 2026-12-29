import type { ReactNode } from "react";

import { Badge } from "#app/components/ui/badge";

/** Marks a row that differs from the rest. The usual state gets no badge, so this one stands out. */
export function ExceptionBadge({ children }: { children: ReactNode }) {
  return <Badge className="bg-muted text-muted-foreground">{children}</Badge>;
}
