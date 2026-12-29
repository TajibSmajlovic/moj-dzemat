import type { ReactNode } from "react";
import { href } from "react-router";

import { ChevronRight } from "lucide-react";

import { SectionHeader, SectionLink } from "#app/components/section-header";
import { guideHref } from "#app/features/guides/guide-routes";
import type { GuideLink } from "#app/features/guides/guides.server";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

const VISIBLE_GUIDES = 4;

type GuidesHomeSectionProps = {
  guides: GuideLink[];
  /** The latest answered questions, which share the page with the guides. */
  answers: ReactNode;
};

export function GuidesHomeSection({ guides, answers }: GuidesHomeSectionProps) {
  return (
    <section aria-labelledby="home-guides-heading" className="mt-10 sm:mt-14">
      <SectionHeader id="home-guides-heading" title="Vodič">
        <SectionLink to={href("/vodic")}>Sve upute i pitanja</SectionLink>
      </SectionHeader>
      <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
        <Column heading="Upute">
          <ul className="border-border bg-card divide-border divide-y overflow-hidden rounded-2xl border shadow-sm">
            {guides.slice(0, VISIBLE_GUIDES).map(({ slug, title }) => (
              <li key={slug}>
                <PublicTransitionLink
                  to={guideHref(slug)}
                  prefetch="intent"
                  className="text-foreground hover:bg-muted/50 focus-visible:ring-ring group flex min-h-12 items-center gap-3 px-4 py-3 text-sm leading-6 font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset sm:min-h-14 sm:text-base"
                >
                  <span className="min-w-0 flex-1 text-pretty wrap-anywhere">{title}</span>
                  <ChevronRight
                    className="text-muted-foreground group-hover:text-primary size-4 shrink-0 transition-colors"
                    aria-hidden="true"
                  />
                </PublicTransitionLink>
              </li>
            ))}
          </ul>
        </Column>
        <Column heading="Pitanja džematlija">{answers}</Column>
      </div>
    </section>
  );
}

function Column({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h3 className="text-muted-foreground mb-2.5 font-sans text-sm font-medium">{heading}</h3>
      {children}
    </div>
  );
}
