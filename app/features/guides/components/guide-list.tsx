import { ChevronRight } from "lucide-react";

import { guideHref } from "#app/features/guides/guide-routes";
import type { GuideLink } from "#app/features/guides/guides.server";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

export function GuideList({ guides }: { guides: GuideLink[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {guides.map(({ slug, title, summary }) => (
        <li key={slug} className="min-w-0">
          <PublicTransitionLink
            to={guideHref(slug)}
            prefetch="intent"
            className="border-border bg-card hover:border-primary/40 focus-visible:ring-ring group flex h-full items-center gap-3 rounded-2xl border p-4 shadow-sm transition-colors focus:outline-none focus-visible:ring-2 sm:p-5"
          >
            <span className="min-w-0 flex-1">
              <span className="font-display text-foreground block text-lg leading-tight font-semibold text-pretty wrap-anywhere">
                {title}
              </span>
              <span className="text-muted-foreground mt-1 block text-sm leading-6 wrap-anywhere">
                {summary}
              </span>
            </span>
            <ChevronRight
              className="text-muted-foreground group-hover:text-primary size-5 shrink-0 transition-colors"
              aria-hidden="true"
            />
          </PublicTransitionLink>
        </li>
      ))}
    </ul>
  );
}
