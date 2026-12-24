import type { ComponentProps } from "react";

import { cn } from "#app/lib/cn";

/** Stays in view at the bottom of a long form. A side panel already leaves room for the system buttons. */
export function FormActions({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "border-border bg-background/95 supports-backdrop-filter:bg-background/85 sticky bottom-0 z-20 flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-sm backdrop-blur in-data-[slot=sheet-content]:pb-3 in-data-[slot=sheet-content]:shadow-none",
        className,
      )}
      {...props}
    />
  );
}
