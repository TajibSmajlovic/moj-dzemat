import { useState } from "react";
import { Form } from "react-router";

import {
  getFormProps,
  getInputProps,
  getSelectProps,
  getTextareaProps,
  useForm,
  type FieldMetadata,
  type SubmissionResult,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";

import { CheckboxField } from "#app/components/forms/checkbox-field";
import { Field } from "#app/components/forms/field";
import { FormActions } from "#app/components/forms/form-actions";
import { SelectField } from "#app/components/forms/select-field";
import { TextareaField } from "#app/components/forms/textarea-field";
import { Button } from "#app/components/ui/button";
import type { ImportantDateRow } from "#app/features/important-dates/admin/components/important-date-list";
import { ImportantDateIntents } from "#app/features/important-dates/admin/important-date-intents";
import {
  DESCRIPTION_MAX,
  ImportantDateFormSchema,
  REMINDER_MESSAGE_MAX,
  ReminderTimingSchema,
  TITLE_MAX,
  type ReminderTiming,
} from "#app/features/important-dates/important-date-schema";
import { nextReminder } from "#app/features/important-dates/reminder";
import { dateToYmd, formatDateTimeLong } from "#app/lib/date";
import { IntentInput } from "#app/lib/intent";

const TIMING_LABEL: Record<ReminderTiming, string> = {
  none: "Bez podsjetnika",
  previous: "Dan ranije u 18:00",
  same: "Na dan događaja u 09:00",
};

type Props = {
  canSchedule: boolean;
  createId: string;
  importantDate: ImportantDateRow | null;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
  onCancel: VoidFunction;
};

export function ImportantDateForm({
  canSchedule,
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
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: ImportantDateFormSchema });
    },
  });
  const [date, setDate] = useState(() => (importantDate ? dateToYmd(importantDate.date) : ""));
  const [yearly, setYearly] = useState(importantDate?.recursYearly ?? false);

  return (
    <Form method="post" {...getFormProps(form)} className="flex min-h-0 flex-1 flex-col">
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
          inputProps={{
            ...getInputProps(fields.date, { type: "date" }),
            onChange: (event) => setDate(event.currentTarget.value),
          }}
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
          <ReminderFields
            reminder={fields.reminder}
            reminderMessage={fields.reminderMessage}
            date={date}
            yearly={yearly}
          />
        ) : null}
      </div>

      <FormActions>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Odustani
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? "Spremanje…" : importantDate ? "Spremi izmjene" : "Sačuvaj"}
        </Button>
      </FormActions>
    </Form>
  );
}

function ReminderFields({
  reminder,
  reminderMessage,
  date,
  yearly,
}: {
  reminder: FieldMetadata<ReminderTiming | undefined>;
  reminderMessage: FieldMetadata<string | null | undefined>;
  date: string;
  yearly: boolean;
}) {
  // Starts from what the select shows, including a value returned with an error.
  const [timing, setTiming] = useState(() =>
    ReminderTimingSchema.catch("none").parse(reminder.initialValue),
  );
  const next = nextReminder(date, yearly, timing, new Date());

  return (
    <fieldset className="border-border/70 space-y-4 rounded-xl border p-3.5">
      <legend className="px-1 text-sm font-medium">Podsjetnik pretplatnicima</legend>

      <SelectField
        label="Kada poslati"
        hint={timing === "none" ? undefined : reminderHint(date, next)}
        errors={reminder.errors}
        selectProps={{
          ...getSelectProps(reminder),
          onChange: (event) => setTiming(ReminderTimingSchema.parse(event.currentTarget.value)),
        }}
      >
        {ReminderTimingSchema.options.map((value) => (
          <option key={value} value={value}>
            {TIMING_LABEL[value]}
          </option>
        ))}
      </SelectField>

      {timing === "none" ? null : (
        <TextareaField
          label="Poruka podsjetnika (nije obavezno)"
          hint="Provjerite da li već šaljete obavijest za isti događaj."
          errors={reminderMessage.errors}
          textareaProps={{
            ...getTextareaProps(reminderMessage),
            maxLength: REMINDER_MESSAGE_MAX,
            rows: 3,
            placeholder: "Ako ostavite prazno, prikazat će se datum.",
          }}
        />
      )}
    </fieldset>
  );
}

function reminderHint(date: string, next: Date | null): string {
  if (next) {
    return `Šalje se ${formatDateTimeLong(next)} po sarajevskom vremenu.`;
  }

  return date ? "Za ovaj datum više nema termina za slanje." : "Odaberite datum događaja.";
}
