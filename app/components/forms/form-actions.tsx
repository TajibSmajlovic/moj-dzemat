import type { ComponentProps } from "react";

import { cn } from "#app/lib/cn";

type FormActionsProps = ComponentProps<"div"> & {
  sticky?: boolean;
};

export function FormActions({ className, sticky = false, ...props }: FormActionsProps) {
  return (
    <div
      className={cn(
        "border-border bg-muted/40 flex items-center justify-end gap-2 border-t px-5 py-3",
        sticky &&
          "bg-background/95 supports-backdrop-filter:bg-background/85 sticky bottom-0 z-20 flex-wrap border-t pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-sm backdrop-blur",
        className,
      )}
      {...props}
    />
  );
}
