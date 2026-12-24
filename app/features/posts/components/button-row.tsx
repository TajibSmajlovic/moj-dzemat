import type { ReactNode } from "react";

/** Buttons of equal weight: beside each other where they fit, otherwise one per row. */
export function ButtonRow({ children }: { children: ReactNode }) {
  return (
    <div className="@container">
      <div className="flex flex-wrap gap-2 *:shrink *:grow *:basis-32 @max-[18rem]:*:whitespace-normal @lg:*:grow-0 @lg:*:basis-auto">
        {children}
      </div>
    </div>
  );
}
