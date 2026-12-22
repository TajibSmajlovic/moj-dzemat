import { useState } from "react";
import { Link } from "react-router";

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
import { FormActions } from "#app/components/forms/form-actions";
import { RichTextField } from "#app/components/forms/rich-text-field";
import { TextareaField } from "#app/components/forms/textarea-field";
import { Button } from "#app/components/ui/button";
import { projectHref } from "#app/features/projects/project-routes";
import { NAME_MAX, projectBasicsSchema, SUMMARY_MAX } from "#app/features/projects/project-schema";
import type { ProjectVisibility } from "#app/features/projects/project-status";
import { dateToYmd } from "#app/lib/date";
import { slugify } from "#app/lib/slugify";

type SavedProject = {
  name: string;
  slug: string;
  summary: string;
  body: string;
  startsOn: Date | null;
  plannedEndOn: Date | null;
  visibility: ProjectVisibility;
};

export const PROJECT_FORM_ID = "project-form";

type Props = {
  /** Missing while a new project is created. */
  project?: SavedProject;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
  cancelTo: string;
};

export function ProjectForm({ project, lastResult, submitting, cancelTo }: Props) {
  const isDraft = !project || project.visibility === "draft";
  const [body, setBody] = useState(project?.body ?? "");
  const [form, fields] = useForm({
    id: PROJECT_FORM_ID,
    lastResult,
    defaultValue: {
      name: project?.name ?? "",
      summary: project?.summary ?? "",
      body: project?.body ?? "",
      startsOn: project?.startsOn ? dateToYmd(project.startsOn) : "",
      plannedEndOn: project?.plannedEndOn ? dateToYmd(project.plannedEndOn) : "",
    },
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ form: element, formData }) {
      const complete = !isDraft || formData.get("publish") === "on";
      const submission = parseWithZod(formData, { schema: projectBasicsSchema({ complete }) });

      // Conform can focus native inputs, but the HTML field is hidden behind Tiptap.
      if (submission.status === "error" && Object.keys(submission.error ?? {})[0] === "body") {
        element.querySelector<HTMLElement>('[contenteditable="true"]')?.focus();
      }

      return submission;
    },
  });
  const address = isDraft ? slugify(fields.name.value ?? "") : project.slug;

  return (
    <EditorForm method="post" {...getFormProps(form)}>
      <div className="space-y-5 px-4 py-5 sm:px-6 sm:py-6">
        <Field
          label="Naziv projekta"
          hint={
            isDraft
              ? `Adresa: ${address ? projectHref(address) : "nastaje iz naziva"}. Zaključava se kad prvi put objavite projekat.`
              : `Adresa: ${projectHref(address)}. Ne mijenja se, da podijeljeni linkovi i odštampani QR kodovi ostanu ispravni.`
          }
          errors={fields.name.errors}
          inputProps={{
            ...getInputProps(fields.name, { type: "text" }),
            maxLength: NAME_MAX,
            placeholder: "npr. Izgradnja divanhane",
            autoComplete: "off",
          }}
        />

        <TextareaField
          label="Kratak opis"
          hint="Jedna ili dvije rečenice. Stoje ispod imena projekta, na kartici i u pregledu linka."
          errors={fields.summary.errors}
          textareaProps={{
            ...getTextareaProps(fields.summary),
            maxLength: SUMMARY_MAX,
            rows: 2,
          }}
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Početak (nije obavezno)"
            errors={fields.startsOn.errors}
            inputProps={getInputProps(fields.startsOn, { type: "date" })}
          />
          <Field
            label="Planirani završetak (nije obavezno)"
            errors={fields.plannedEndOn.errors}
            inputProps={getInputProps(fields.plannedEndOn, { type: "date" })}
          />
        </div>

        <RichTextField
          id={fields.body.id}
          name={fields.body.name}
          label="O projektu"
          errorId={fields.body.errorId}
          errors={fields.body.errors}
          value={body}
          onEdit={setBody}
          placeholder="Šta gradimo, zašto i kako će sredstva biti utrošena…"
        />
      </div>

      <FormActions sticky className="flex-wrap">
        <Button type="button" variant="ghost" className="min-h-11" asChild>
          <Link to={cancelTo}>Odustani</Link>
        </Button>
        {/* First in the form, so pressing Enter never publishes. */}
        <Button type="submit" className="min-h-11" disabled={submitting}>
          {submitting ? "Spremanje…" : isDraft ? "Sačuvaj nacrt" : "Spremi izmjene"}
        </Button>
        {isDraft ? (
          <Button
            type="submit"
            name="publish"
            value="on"
            variant="outline"
            className="min-h-11"
            disabled={submitting}
          >
            Sačuvaj i objavi
          </Button>
        ) : null}
      </FormActions>
    </EditorForm>
  );
}
