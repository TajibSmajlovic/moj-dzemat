import type { ReactNode } from "react";
import { Link } from "react-router";

import { cn } from "#app/lib/cn";

type FilterLinkProps = { to: string; active: boolean; children: ReactNode };

/** One choice in a row of filters. The address keeps it, so it can be shared and reloaded. */
export function FilterLink({ to, active, children }: FilterLinkProps) {
  return (
    <Link
      to={to}
      preventScrollReset
      prefetch="intent"
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-visible:ring-ring inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-balance transition-[background-color,color,box-shadow] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 sm:px-4 sm:py-2",
        active
          ? "bg-primary text-primary-foreground shadow-md"
          : "bg-muted hover:bg-accent hover:text-accent-foreground",
      )}
    >
      {children}
    </Link>
  );
}
