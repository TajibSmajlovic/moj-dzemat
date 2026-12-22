import type { ReactNode } from "react";

import type { LucideIcon } from "lucide-react";

type EmptyStateProps = {
  icon: LucideIcon;
  heading: string;
  description: string;
  action?: ReactNode;
};

/** Says why a place is empty and, when there is one, offers the next step. */
export function EmptyState({ icon: Icon, heading, description, action }: EmptyStateProps) {
  return (
    <div className="border-border bg-card rounded-2xl border px-6 py-12 text-center sm:px-12">
      <div className="mx-auto max-w-md space-y-3">
        <span className="bg-primary/10 text-primary mx-auto flex size-14 items-center justify-center rounded-full">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2 className="font-display text-foreground text-xl font-semibold text-balance">
          {heading}
        </h2>
        <p className="text-muted-foreground text-sm leading-relaxed text-pretty">{description}</p>
        {action ? <div className="pt-2">{action}</div> : null}
      </div>
    </div>
  );
}
