import type { ComponentPropsWithoutRef } from "react";

import { cn } from "#app/lib/cn";

/**
 * Stays in view at the bottom of a long form. On a phone the buttons fill every row,
 * so those that move to a second row still line up. A side panel already leaves room
 * for the system buttons.
 */
export function FormActions({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      ref={keepMessagesAbove}
      className={cn(
        "border-border bg-background/95 supports-backdrop-filter:bg-background/85 sticky bottom-0 z-20 flex flex-wrap items-center justify-end gap-2 border-t px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-sm backdrop-blur *:max-w-full *:whitespace-normal in-data-[slot=sheet-content]:pb-3 in-data-[slot=sheet-content]:shadow-none max-sm:*:grow sm:px-5 [&>:is(a,button)]:min-h-11",
        className,
      )}
      {...props}
    />
  );
}

const actionRows = new Set<HTMLElement>();

/**
 * The toaster stands on `--form-actions`, so "Sačuvano" never covers the button that comes
 * next. A side panel can open over a page with its own buttons, so the tallest row counts.
 */
function keepMessagesAbove(row: HTMLDivElement) {
  const observer = new ResizeObserver(shareHeight);

  actionRows.add(row);
  observer.observe(row, { box: "border-box" });

  return () => {
    observer.disconnect();
    actionRows.delete(row);
    shareHeight();
  };
}

function shareHeight() {
  const tallest = Math.max(0, ...Array.from(actionRows, (row) => row.offsetHeight));

  document.documentElement.style.setProperty("--form-actions", `${tallest}px`);
}
