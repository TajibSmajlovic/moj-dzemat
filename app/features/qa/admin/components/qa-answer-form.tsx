import { useMemo, useState } from "react";
import { Link } from "react-router";

import { getFormProps, getTextareaProps, useForm, type SubmissionResult } from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { Save } from "lucide-react";

import { ExceptionBadge } from "#app/components/admin/exception-badge";
import { EditorForm } from "#app/components/forms/editor-form";
import { FormActions } from "#app/components/forms/form-actions";
import { TextareaField } from "#app/components/forms/textarea-field";
import { useEarlyEdit } from "#app/components/forms/use-early-edit";
import { Button } from "#app/components/ui/button";
import { QA_ANSWER_MAX_LENGTH, QaAnswerSchema } from "#app/features/qa/qa-schema";
import type { AdminQuestionRow } from "#app/features/qa/qa.server";
import { formatDateShort } from "#app/lib/date";

type QaAnswerFormProps = {
  question: AdminQuestionRow;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
  cancelTo: string;
};

export function QaAnswerForm({ question, lastResult, submitting, cancelTo }: QaAnswerFormProps) {
  const [answer, setAnswer] = useState(question.answer ?? "");
  const answerRef = useEarlyEdit<HTMLTextAreaElement>(answer, setAnswer);
  const [form, fields] = useForm({
    id: `qa-answer-${question.id}`,
    lastResult,
    defaultValue: { answer: question.answer ?? "" },
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: QaAnswerSchema });
    },
  });

  const { defaultValue: _defaultValue, ...answerTextareaProps } = useMemo(
    () => getTextareaProps(fields.answer),
    [fields.answer],
  );

  return (
    <EditorForm method="post" {...getFormProps(form)} className="flex flex-col">
      <div className="space-y-5 px-5 py-4">
        <section className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-foreground font-sans text-sm font-medium">Pitanje</h2>
            <span className="text-muted-foreground text-xs">
              Poslano {formatDateShort(question.createdAt)}
            </span>
            {question.isHidden ? <ExceptionBadge>Sakriveno</ExceptionBadge> : null}
          </div>
          <div className="border-border/70 bg-muted/40 text-foreground rounded-lg border px-4 py-3 text-sm leading-6 whitespace-pre-wrap">
            {question.question}
          </div>
        </section>

        <TextareaField
          label="Odgovor"
          hint={
            <span className="flex flex-wrap items-center justify-between gap-2 leading-5">
              <span>Odgovor se prikazuje kao običan tekst, s očuvanim prelomima redova.</span>
              <span className="font-medium tabular-nums">
                {answer.length}/{QA_ANSWER_MAX_LENGTH}
              </span>
            </span>
          }
          errors={fields.answer.errors}
          textareaProps={{
            ...answerTextareaProps,
            ref: answerRef,
            value: answer,
            maxLength: QA_ANSWER_MAX_LENGTH,
            placeholder: "Upišite odgovor koji će biti prikazan javno.",
            onChange: (event) => setAnswer(event.currentTarget.value),
            className: "min-h-64 resize-y text-sm leading-6",
          }}
        />
      </div>

      <FormActions>
        <Button type="button" variant="ghost" asChild>
          <Link to={cancelTo}>Odustani</Link>
        </Button>
        <Button type="submit" className="gap-2" disabled={submitting}>
          <Save className="h-4 w-4" aria-hidden="true" />
          {submitting ? "Čuvanje…" : "Sačuvaj odgovor"}
        </Button>
      </FormActions>
    </EditorForm>
  );
}
