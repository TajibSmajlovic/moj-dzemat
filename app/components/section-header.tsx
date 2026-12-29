import type { ReactNode } from "react";

import { ArrowRight } from "lucide-react";

import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

type SectionHeaderProps = {
  /** For the `aria-labelledby` of the section. */
  id: string;
  title: string;
  /** Beside the title, usually one `SectionLink` to the whole list. */
  children?: ReactNode;
};

/** Every section of the homepage starts with this row, so their titles read as one level. */
export function SectionHeader({ id, title, children }: SectionHeaderProps) {
  return (
    <div className="mb-4 flex min-h-11 flex-wrap items-center justify-between gap-x-4">
      <h2 id={id} className="font-display text-foreground text-lg font-semibold sm:text-xl">
        {title}
      </h2>
      {children}
    </div>
  );
}

export function SectionLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <PublicTransitionLink
      to={to}
      prefetch="intent"
      className="text-primary hover:text-primary/80 inline-flex min-h-11 items-center gap-1 text-sm font-medium"
    >
      {children}
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </PublicTransitionLink>
  );
}
