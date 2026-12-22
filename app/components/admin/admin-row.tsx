import type { ReactNode } from "react";
import { Link } from "react-router";

import { ChevronRight } from "lucide-react";

type AdminRowProps = {
  to: string;
  title: string;
  children?: ReactNode;
  /** The state of the record, beside the text or below it on a phone. */
  status?: ReactNode;
  /** Replaces the arrow, e.g. with the buttons that move the row. */
  controls?: ReactNode;
};

/** A list row that opens its record wherever it is pressed. */
export function AdminRow({ to, title, children, status, controls }: AdminRowProps) {
  return (
    <li className="hover:bg-muted/40 relative flex items-center gap-3 p-4 transition-colors sm:px-5">
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <Link
            to={to}
            preventScrollReset
            className="focus-visible:after:ring-ring font-medium wrap-anywhere after:absolute after:inset-0 focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset"
          >
            {title}
          </Link>
          {children}
        </div>
        {status}
      </div>
      {controls ? (
        <div className="relative z-10 flex shrink-0 gap-1">{controls}</div>
      ) : (
        <ChevronRight className="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
      )}
    </li>
  );
}
