import { href, Link } from "react-router";

import { ArrowRight, MessageCircleQuestion } from "lucide-react";

import { EmptyState } from "#app/components/empty-state";
import { Button } from "#app/components/ui/button";
import { QaAccordion } from "#app/features/qa/components/qa-accordion";
import type { PublicQuestion } from "#app/features/qa/qa.server";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

type QaHomePreviewProps = {
  questions: PublicQuestion[];
};

export function QaHomePreview({ questions }: QaHomePreviewProps) {
  return (
    <section
      aria-labelledby="qa-home-preview-heading"
      className="border-border/60 mt-8 border-t border-b py-8 sm:mt-10 sm:py-10"
    >
      <div className="grid grid-cols-1 gap-6 wrap-anywhere lg:grid-cols-[0.9fr_2fr] lg:gap-8">
        <div className="space-y-3">
          <p className="text-gold-foreground text-xs font-semibold tracking-[0.14em] uppercase">
            Odgovori na vaša pitanja
          </p>
          <h2
            id="qa-home-preview-heading"
            className="font-display text-foreground text-2xl leading-tight font-semibold text-balance sm:text-3xl"
          >
            Pitanja i odgovori
          </h2>
          <p className="text-muted-foreground text-sm leading-6 sm:text-base sm:leading-7">
            Pogledajte najnovije odgovore na pitanja ili{" "}
            <Link
              to={`${href("/pitanja-i-odgovori")}#postavi-pitanje`}
              prefetch="intent"
              className="text-primary font-medium underline-offset-4 transition-colors hover:underline"
            >
              postavite
            </Link>{" "}
            svoje pitanje.
          </p>
        </div>

        {questions.length > 0 ? (
          <QaAccordion questions={questions} />
        ) : (
          <EmptyState
            icon={MessageCircleQuestion}
            heading="Još nema odgovora"
            description="Pitanje objavljujemo zajedno s odgovorom, kad ga admin pripremi."
            action={
              <Button asChild variant="outline" className="min-h-11">
                <Link to={`${href("/pitanja-i-odgovori")}#postavi-pitanje`} prefetch="intent">
                  Postavi pitanje
                </Link>
              </Button>
            }
          />
        )}
      </div>

      {questions.length > 0 ? (
        <div className="mt-6 flex justify-center sm:mt-8">
          <Button
            asChild
            size="lg"
            className="h-auto min-h-10 max-w-full rounded-full px-6 text-balance whitespace-normal shadow-sm"
          >
            <PublicTransitionLink to={href("/pitanja-i-odgovori")} prefetch="intent">
              Pogledaj sva pitanja
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </PublicTransitionLink>
          </Button>
        </div>
      ) : null}
    </section>
  );
}
