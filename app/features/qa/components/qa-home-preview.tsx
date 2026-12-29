import { Link } from "react-router";

import { MessageCircleQuestion } from "lucide-react";

import { EmptyState } from "#app/components/empty-state";
import { SectionHeader, SectionLink } from "#app/components/section-header";
import { Button } from "#app/components/ui/button";
import { LatestAnswers } from "#app/features/qa/components/latest-answers";
import { askQuestionHref, questionsHref } from "#app/features/qa/qa-routes";
import type { PublicQuestion } from "#app/features/qa/qa.server";

type QaHomePreviewProps = {
  questions: PublicQuestion[];
};

export function QaHomePreview({ questions }: QaHomePreviewProps) {
  const hasAnswers = questions.length > 0;

  return (
    <section aria-labelledby="qa-home-preview-heading" className="mt-10 wrap-anywhere sm:mt-14">
      <SectionHeader id="qa-home-preview-heading" title="Pitanja i odgovori">
        {hasAnswers ? <SectionLink to={questionsHref()}>Pogledaj sva pitanja</SectionLink> : null}
      </SectionHeader>

      {hasAnswers ? (
        <LatestAnswers questions={questions} />
      ) : (
        <EmptyState
          icon={MessageCircleQuestion}
          heading="Još nema odgovora"
          description="Pitanje objavljujemo zajedno s odgovorom, kad ga admin pripremi."
          action={
            <Button asChild variant="outline" className="min-h-11">
              <Link to={askQuestionHref()} prefetch="intent">
                Postavi pitanje
              </Link>
            </Button>
          }
        />
      )}
    </section>
  );
}
