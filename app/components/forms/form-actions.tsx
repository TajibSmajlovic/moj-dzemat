import type { ComponentProps } from "react";

import { cn } from "#app/lib/cn";

/**
 * Stays in view at the bottom of a long form. On a phone the buttons fill every row,
 * so those that move to a second row still line up. A side panel already leaves room
 * for the system buttons.
 */
export function FormActions({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "border-border bg-background/95 supports-backdrop-filter:bg-background/85 sticky bottom-0 z-20 flex flex-wrap items-center justify-end gap-2 border-t px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-sm backdrop-blur *:max-w-full *:whitespace-normal in-data-[slot=sheet-content]:pb-3 in-data-[slot=sheet-content]:shadow-none max-sm:*:grow sm:px-5 [&>:is(a,button)]:min-h-11",
        className,
      )}
      {...props}
    />
  );
}
