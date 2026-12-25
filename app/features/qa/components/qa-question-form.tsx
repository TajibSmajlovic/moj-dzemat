import { Form, useNavigation } from "react-router";

import { getFormProps, getTextareaProps, useForm, type SubmissionResult } from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { Send } from "lucide-react";

import { HoneypotInputs } from "#app/components/forms/honeypot";
import { TextareaField } from "#app/components/forms/textarea-field";
import { Alert, AlertDescription } from "#app/components/ui/alert";
import { Button } from "#app/components/ui/button";
import { QA_QUESTION_MAX_LENGTH, QaSubmitSchema } from "#app/features/qa/qa-schema";
import type { HoneypotToken } from "#app/lib/honeypot";

type QaQuestionFormProps = {
  honeypot: HoneypotToken;
  lastResult: SubmissionResult<string[]> | null;
  rateLimited?: boolean;
  formId?: string;
};

export function QaQuestionForm({
  honeypot,
  lastResult,
  rateLimited = false,
  formId = "qa-submit-form",
}: QaQuestionFormProps) {
  const navigation = useNavigation();
  const [form, fields] = useForm({
    id: formId,
    lastResult,
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: QaSubmitSchema });
    },
  });

  const submitting = navigation.state !== "idle";

  return (
    <div className="flex grow flex-col gap-4">
      {rateLimited ? (
        <Alert>
          <AlertDescription>
            Previše pokušaja iz vaše mreže. Pokušajte ponovo za sat vremena.
          </AlertDescription>
        </Alert>
      ) : null}

      {form.errors?.length ? (
        <Alert variant="destructive">
          <AlertDescription>{form.errors[0]}</AlertDescription>
        </Alert>
      ) : null}

      <Form method="post" {...getFormProps(form)} className="flex grow flex-col gap-5">
        <HoneypotInputs token={honeypot} />

        <TextareaField
          label="Vaše pitanje"
          errors={fields.question.errors}
          className="grow"
          textareaProps={{
            ...getTextareaProps(fields.question),
            maxLength: QA_QUESTION_MAX_LENGTH,
            placeholder: "Upišite pitanje koje želite postaviti.",
            className:
              "min-h-20 grow resize-none leading-6 max-sm:field-sizing-fixed sm:min-h-36 lg:resize-y",
          }}
        />

        <Button type="submit" className="h-11 w-full gap-2 lg:h-9" disabled={submitting}>
          <Send className="h-4 w-4" aria-hidden="true" />
          {submitting ? "Slanje…" : "Pošalji pitanje"}
        </Button>
      </Form>
    </div>
  );
}
