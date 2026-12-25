import { ScanText } from "lucide-react";

import { Badge } from "#app/components/ui/badge";

/** Marks a value read from a photo until the editor changes it. Fields reference it by `id`. */
export function FromImageNote({ id }: { id: string }) {
  return (
    <Badge id={id} className="bg-secondary/15 text-gold-foreground self-start">
      <ScanText className="h-3.5 w-3.5" aria-hidden="true" />
      Sa slike – provjeri
    </Badge>
  );
}
