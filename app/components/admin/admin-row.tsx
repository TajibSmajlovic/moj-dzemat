import type { ReactNode } from "react";
import { Link } from "react-router";

import { ChevronRight } from "lucide-react";

type AdminRowProps = {
  to: string;
  title: string;
  /** Stands before the text, such as the day of an event. */
  leading?: ReactNode;
  children?: ReactNode;
  /** The state of the record, beside the text or below it on a phone. */
  status?: ReactNode;
  /** A short figure at the right edge, also on a phone. */
  figure?: ReactNode;
  /** Replaces the arrow, e.g. with the buttons that move the row. */
  controls?: ReactNode;
};

/** A list row that opens its record wherever it is pressed. */
export function AdminRow({
  to,
  title,
  leading,
  children,
  status,
  figure,
  controls,
}: AdminRowProps) {
  return (
    <li className="hover:bg-muted/40 relative flex items-center gap-3 p-4 transition-colors sm:px-5">
      {leading}
      {/* Enlarged text moves the figure below the name instead of squeezing it. */}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-1 basis-32 flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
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
        {figure ? <div className="shrink-0 text-sm tabular-nums">{figure}</div> : null}
      </div>
      {controls ? (
        <div className="relative z-10 flex shrink-0 gap-1">{controls}</div>
      ) : (
        <ChevronRight className="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
      )}
    </li>
  );
}
