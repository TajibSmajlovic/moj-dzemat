import { useState } from "react";

import {
  FormProvider,
  getFormProps,
  getInputProps,
  getTextareaProps,
  useForm,
  type SubmissionResult,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";

import { CheckboxField } from "#app/components/forms/checkbox-field";
import { EditorForm } from "#app/components/forms/editor-form";
import { Field } from "#app/components/forms/field";
import { FormActions } from "#app/components/forms/form-actions";
import { ReminderTimingField } from "#app/components/forms/reminder-timing-field";
import { TextareaField } from "#app/components/forms/textarea-field";
import { Button } from "#app/components/ui/button";
import type { ImportantDateRow } from "#app/features/important-dates/admin/components/important-date-list";
import { ImportantDateIntents } from "#app/features/important-dates/admin/important-date-intents";
import {
  DESCRIPTION_MAX,
  ImportantDateFormSchema,
  REMINDER_MESSAGE_MAX,
  TITLE_MAX,
} from "#app/features/important-dates/important-date-schema";
import { dateToYmd } from "#app/lib/date";
import { IntentInput } from "#app/lib/intent";

type Props = {
  canSchedule: boolean;
  decidedDays?: readonly string[];
  createId: string;
  importantDate: ImportantDateRow | null;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
  onCancel: VoidFunction;
};

export function ImportantDateForm({
  canSchedule,
  decidedDays = [],
  createId,
  importantDate,
  lastResult,
  submitting,
  onCancel,
}: Props) {
  const [form, fields] = useForm({
    id: importantDate ? `important-date-${importantDate.id}` : "important-date-new",
    lastResult,
    defaultValue: importantDate
      ? {
          reminder: importantDate.reminder,
          reminderMessage: importantDate.reminderMessage ?? "",
          title: importantDate.title,
          date: dateToYmd(importantDate.date),
          description: importantDate.description ?? "",
          recursYearly: importantDate.recursYearly ? "on" : undefined,
        }
      : undefined,
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: ImportantDateFormSchema });
    },
  });
  // Conform reads a checkbox only with the next change of another field.
  const [yearly, setYearly] = useState(importantDate?.recursYearly ?? false);
  const reminds = (fields.reminder.value ?? "none") !== "none";

  return (
    <EditorForm method="post" {...getFormProps(form)} className="flex min-h-0 flex-1 flex-col">
      {importantDate ? (
        <input type="hidden" name="id" value={importantDate.id} />
      ) : (
        <input type="hidden" name="createId" value={createId} />
      )}
      <IntentInput
        intent={importantDate ? ImportantDateIntents.Update : ImportantDateIntents.Create}
      />

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        <Field
          label="Naslov"
          errors={fields.title.errors}
          inputProps={{
            ...getInputProps(fields.title, { type: "text" }),
            maxLength: TITLE_MAX,
            placeholder: "npr. Bajram namaz",
          }}
        />

        <Field
          label="Datum"
          errors={fields.date.errors}
          inputProps={getInputProps(fields.date, { type: "date" })}
        />

        <TextareaField
          label="Opis (nije obavezno)"
          errors={fields.description.errors}
          textareaProps={{
            ...getTextareaProps(fields.description),
            maxLength: DESCRIPTION_MAX,
            rows: 4,
            placeholder: "Kratak opis koji se prikazuje uz datum…",
          }}
        />

        <CheckboxField
          id={fields.recursYearly.id}
          name={fields.recursYearly.name}
          label="Ponavlja se svake godine"
          description="Prikazuje se istog dana i mjeseca svake godine, počevši od odabrane godine. Pokretne vjerske datume unesite posebno za svaku godinu."
          defaultChecked={fields.recursYearly.initialValue === "on"}
          onCheckedChange={(value) => setYearly(value === true)}
        />

        {canSchedule ? (
          <fieldset className="border-border/70 space-y-5 rounded-xl border p-3.5">
            <legend className="px-1 text-sm font-medium">Podsjetnik pretplatnicima</legend>

            <FormProvider context={form.context}>
              <ReminderTimingField
                label="Kada poslati"
                field={fields.reminder}
                event={{ date: fields.date.value, yearly, decidedDays }}
              />
            </FormProvider>

            {reminds ? (
              <TextareaField
                label="Poruka podsjetnika (nije obavezno)"
                hint="Provjerite da li već šaljete obavijest za isti događaj."
                errors={fields.reminderMessage.errors}
                textareaProps={{
                  ...getTextareaProps(fields.reminderMessage),
                  maxLength: REMINDER_MESSAGE_MAX,
                  rows: 3,
                  placeholder: "Ako ostavite prazno, prikazat će se datum.",
                }}
              />
            ) : null}
          </fieldset>
        ) : null}
      </div>

      <FormActions>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Odustani
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? "Čuvanje…" : importantDate ? "Sačuvaj izmjene" : "Sačuvaj"}
        </Button>
      </FormActions>
    </EditorForm>
  );
}
