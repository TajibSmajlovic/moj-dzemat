import { useState } from "react";
import { Link } from "react-router";

import {
  getFormProps,
  getInputProps,
  getSelectProps,
  getTextareaProps,
  useForm,
  type SubmissionResult,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";

import { EditorForm } from "#app/components/forms/editor-form";
import { Field } from "#app/components/forms/field";
import { FormActions } from "#app/components/forms/form-actions";
import { RichTextField } from "#app/components/forms/rich-text-field";
import { SelectField } from "#app/components/forms/select-field";
import { TextareaField } from "#app/components/forms/textarea-field";
import { Button } from "#app/components/ui/button";
import { projectHref } from "#app/features/projects/project-routes";
import { NAME_MAX, projectBasicsSchema, SUMMARY_MAX } from "#app/features/projects/project-schema";
import {
  PROJECT_STATUSES,
  PROJECT_STATUS_LABEL,
  type ProjectStatus,
  type ProjectVisibility,
} from "#app/features/projects/project-status";
import { dateToYmd } from "#app/lib/date";
import { slugify } from "#app/lib/slugify";

type SavedProject = {
  name: string;
  slug: string;
  summary: string;
  body: string;
  status: ProjectStatus;
  startsOn: Date | null;
  plannedEndOn: Date | null;
  visibility: ProjectVisibility;
};

type Props = {
  /** Missing while a new project is created. */
  project?: SavedProject;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
  cancelTo: string;
};

export function ProjectForm({ project, lastResult, submitting, cancelTo }: Props) {
  const isDraft = !project || project.visibility === "draft";
  const [name, setName] = useState(project?.name ?? "");
  const [body, setBody] = useState(project?.body ?? "");
  const [form, fields] = useForm({
    id: "project-form",
    lastResult,
    defaultValue: {
      name: project?.name ?? "",
      summary: project?.summary ?? "",
      body: project?.body ?? "",
      status: project?.status ?? "preparing",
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
  const address = isDraft ? slugify(name) : project.slug;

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
            onChange: (event) => setName(event.currentTarget.value),
          }}
        />

        <TextareaField
          label="Kratak opis"
          hint="Jedna ili dvije rečenice za karticu projekta i pregled linka."
          errors={fields.summary.errors}
          textareaProps={{
            ...getTextareaProps(fields.summary),
            maxLength: SUMMARY_MAX,
            rows: 2,
          }}
        />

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

        <div className="grid gap-5 sm:grid-cols-3">
          <SelectField
            label="Status radova"
            errors={fields.status.errors}
            selectProps={getSelectProps(fields.status)}
          >
            {PROJECT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {PROJECT_STATUS_LABEL[status]}
              </option>
            ))}
          </SelectField>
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
