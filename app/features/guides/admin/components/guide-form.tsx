import { useState, type ReactNode } from "react";
import { href, Link } from "react-router";

import {
  getFormProps,
  getInputProps,
  getTextareaProps,
  useForm,
  type SubmissionResult,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";

import { EditorForm } from "#app/components/forms/editor-form";
import { Field } from "#app/components/forms/field";
import { focusFirstError } from "#app/components/forms/focus-first-error";
import { FormActions } from "#app/components/forms/form-actions";
import { RichTextField } from "#app/components/forms/rich-text-field";
import { TextareaField } from "#app/components/forms/textarea-field";
import { usePublishAttempt } from "#app/components/forms/use-publish-attempt";
import { Button } from "#app/components/ui/button";
import { GuideIntents } from "#app/features/guides/admin/guide-intents";
import { guideHref } from "#app/features/guides/guide-routes";
import {
  guideSchema,
  SUMMARY_MAX,
  TITLE_MAX,
  type GuideInput,
  type GuideValues,
} from "#app/features/guides/guide-schema";
import type { AdminGuide } from "#app/features/guides/guides.server";
import { dateToYmd } from "#app/lib/date";
import { IntentInput } from "#app/lib/intent";
import { slugify } from "#app/lib/slugify";

type Props = {
  /** Missing while a new guide is created. */
  guide?: AdminGuide;
  /** The prepared text a new guide starts with. */
  template?: GuideInput;
  /** Chooses the `contacts` of the guide. */
  contactPicker: ReactNode;
  canEditContacts: boolean;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
  cancelTo: string;
  /** Deletes the guide, beside the other actions. */
  removal?: ReactNode;
};

function savedValues({ title, summary, body, reviewedOn }: AdminGuide): GuideInput {
  return { title, summary, body, reviewedOn: reviewedOn ? dateToYmd(reviewedOn) : "" };
}

export function GuideForm({
  guide,
  template,
  canEditContacts,
  contactPicker,
  lastResult,
  submitting,
  cancelTo,
  removal,
}: Props) {
  const isPublished = guide?.visibility === "published";
  const initial = guide ? savedValues(guide) : template;
  const [body, setBody] = useState(initial?.body ?? "");
  const attemptsPublish = usePublishAttempt();
  const [form, fields] = useForm<GuideInput, GuideValues>({
    id: "guide-form",
    lastResult,
    defaultValue: initial,
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ form: element, formData }) {
      const submission = parseWithZod(formData, {
        schema: (intent) =>
          guideSchema({ complete: attemptsPublish(intent, formData) || isPublished }),
      });

      focusFirstError(element, submission);

      return submission;
    },
  });

  return (
    <EditorForm method="post" {...getFormProps(form)}>
      <IntentInput intent={GuideIntents.Save} />
      <div className="space-y-5 px-4 py-5 sm:px-6 sm:py-6">
        <Field
          label="Naslov"
          hint={addressHint(guide, fields.title.value)}
          errors={fields.title.errors}
          inputProps={{
            ...getInputProps(fields.title, { type: "text" }),
            maxLength: TITLE_MAX,
            placeholder: "npr. Kako upisati dijete u mekteb",
            autoComplete: "off",
          }}
        />

        <TextareaField
          label="Kratak opis"
          hint="Jedna rečenica. Stoji ispod naslova, na spisku uputa i u pregledu linka."
          errors={fields.summary.errors}
          textareaProps={{ ...getTextareaProps(fields.summary), maxLength: SUMMARY_MAX, rows: 2 }}
        />

        <section aria-labelledby="guide-contacts" className="space-y-3">
          <h2 id="guide-contacts" className="text-foreground font-sans text-sm font-medium">
            Koga nazvati (nije obavezno)
          </h2>
          <p className="text-muted-foreground text-xs leading-5">
            Označite koga posjetilac treba nazvati. Brojevi stoje iznad upute i pozivaju se dodirom.
            {canEditContacts ? (
              <>
                {" "}
                Mijenjate ih na stranici{" "}
                <Link
                  to={href("/admin/kontakt")}
                  className="text-primary font-medium hover:underline"
                >
                  Kontakt
                </Link>
                , svuda odjednom.
              </>
            ) : null}
          </p>
          {contactPicker}
        </section>

        <RichTextField
          id={fields.body.id}
          name={fields.body.name}
          label="Uputa"
          errorId={fields.body.errorId}
          errors={fields.body.errors}
          value={body}
          onEdit={setBody}
          placeholder="Napišite korake redom kojim ih čovjek treba uraditi…"
        />

        <Field
          label="Zadnji put provjereno"
          hint="Dan kad je imam, odbor ili Medžlis potvrdio da je sve tačno. Posjetioci ga vide ispod upute."
          errors={fields.reviewedOn.errors}
          inputProps={{
            ...getInputProps(fields.reviewedOn, { type: "date" }),
            className: "sm:max-w-56",
          }}
        />
      </div>

      <FormActions>
        {removal}
        <Button type="button" variant="ghost" asChild>
          <Link to={cancelTo}>Odustani</Link>
        </Button>
        {/* First in the form, so pressing Enter never publishes. */}
        <Button type="submit" disabled={submitting}>
          {submitting ? "Čuvanje…" : isPublished ? "Sačuvaj izmjene" : "Sačuvaj bez objave"}
        </Button>
        {isPublished ? null : (
          <Button type="submit" name="publish" value="on" variant="outline" disabled={submitting}>
            Sačuvaj i objavi
          </Button>
        )}
      </FormActions>
    </EditorForm>
  );
}

function addressHint(guide: AdminGuide | undefined, title = ""): string {
  if (guide && guide.visibility !== "draft") {
    return `Adresa: ${guideHref(guide.slug)}. Ne mijenja se, da podijeljeni linkovi ostanu ispravni.`;
  }

  const slug = slugify(title);

  return `Adresa: ${slug ? guideHref(slug) : "nastaje iz naslova"}. Zaključava se kad prvi put objavite uputu.`;
}
