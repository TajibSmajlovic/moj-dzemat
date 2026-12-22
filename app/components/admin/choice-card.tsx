import { Link } from "react-router";

import { ChevronRight, type LucideIcon } from "lucide-react";

import { cn } from "#app/lib/cn";

type ChoiceCardProps = {
  to: string;
  icon: LucideIcon;
  title: string;
  description: string;
  /** The choice without a prepared start. */
  open?: boolean;
};

/** One answer to "what are you making?". A plain link, so it works before JavaScript loads. */
export function ChoiceCard({ to, icon: Icon, title, description, open = false }: ChoiceCardProps) {
  return (
    <li>
      <Link
        to={to}
        className={cn(
          "border-border hover:border-primary/50 hover:bg-primary/5 focus-visible:border-ring focus-visible:ring-ring/50 group flex h-full items-center gap-4 rounded-2xl border p-4 transition-colors outline-none focus-visible:ring-[3px]",
          open ? "border-dashed" : "bg-card shadow-sm",
        )}
      >
        <span className="bg-primary/10 text-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-foreground block font-semibold">{title}</span>
          <span className="text-muted-foreground block text-sm">{description}</span>
        </span>
        <ChevronRight
          className="text-muted-foreground group-hover:text-primary h-5 w-5 shrink-0"
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}
