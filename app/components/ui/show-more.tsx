import type { ReactNode } from "react";

import { ChevronDown } from "lucide-react";

import { cn } from "#app/lib/cn";

type ShowMoreProps = {
  /** Says what opens, for example "Prikaži još (4)". */
  label: string;
  children: ReactNode;
  /** Starts open, for a link that points to something inside. */
  open?: boolean;
  /** "row" closes a bordered list; "text" stands under text or photos. */
  variant?: "row" | "text";
};

/**
   Keeps the rest of a long section closed, without JavaScript. The
   switch stays below what it opens, so the section reads on without a
   break. Browsers without `::details-content` show it above instead.
 */
export function ShowMore({ label, children, open, variant = "row" }: ShowMoreProps) {
  return (
    <details
      open={open}
      className="group/more flex scroll-mt-32 flex-col details-content:-order-1"
      onToggle={({ currentTarget }) => {
        // What stood above the switch is gone, so it can end up off screen.
        if (!currentTarget.open) currentTarget.scrollIntoView({ block: "nearest" });
      }}
    >
      <summary
        className={cn(
          "text-primary focus-visible:ring-ring flex min-h-12 cursor-pointer list-none items-center gap-2 text-sm font-medium focus:outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden",
          variant === "row" &&
            "border-border/60 hover:bg-accent/40 justify-center rounded-b-2xl border-t px-4 transition-colors focus-visible:ring-inset",
          variant === "text" && "self-start rounded-sm",
        )}
      >
        <span className="group-open/more:hidden">{label}</span>
        <span className="hidden group-open/more:inline">Prikaži manje</span>
        <ChevronDown
          className="h-4 w-4 transition-transform group-open/more:rotate-180 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </summary>
      {children}
    </details>
  );
}
