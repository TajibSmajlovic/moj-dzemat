import { Link } from "react-router";

import { QaAccordion } from "#app/features/qa/components/qa-accordion";
import { askQuestionHref } from "#app/features/qa/qa-routes";
import type { PublicQuestion } from "#app/features/qa/qa.server";

/** The answers beside the guides on the homepage, with a way to ask. */
export function LatestAnswers({ questions }: { questions: PublicQuestion[] }) {
  return (
    <>
      <QaAccordion questions={questions} className="wrap-anywhere" />
      <p className="text-muted-foreground mt-1 text-sm">
        {questions.length > 0 ? "Nema vašeg pitanja?" : "Još nema objavljenih odgovora."}{" "}
        <Link
          to={askQuestionHref()}
          prefetch="intent"
          className="text-primary inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
        >
          Postavite pitanje
        </Link>
      </p>
    </>
  );
}
