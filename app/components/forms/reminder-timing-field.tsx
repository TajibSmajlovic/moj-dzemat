import { getSelectProps, type FieldMetadata } from "@conform-to/react";

import { SelectField } from "#app/components/forms/select-field";
import { useOwnField } from "#app/components/forms/use-own-field";
import { reminderHint, ReminderTimingSchema, type ReminderTiming } from "#app/lib/reminder";

const TIMING_LABEL: Record<ReminderTiming, string> = {
  none: "Bez podsjetnika",
  previous: "Dan ranije u 18:00",
  same: "Na dan događaja u 09:00",
};

type ReminderTimingFieldProps<FormSchema extends Record<string, unknown>> = {
  label: string;
  field: FieldMetadata<ReminderTiming | undefined, FormSchema>;
  /** The event as the form holds it now, for the note about the send time. */
  event: Omit<Parameters<typeof reminderHint>[0], "timing" | "now">;
};

/** Lets an editor choose when subscribers are reminded of an event. */
export function ReminderTimingField<FormSchema extends Record<string, unknown>>({
  label,
  field: formField,
  event,
}: ReminderTimingFieldProps<FormSchema>) {
  const field = useOwnField(formField);
  const { key, ...selectProps } = getSelectProps(field);
  const timing = ReminderTimingSchema.catch("none").parse(field.value);

  return (
    <SelectField
      key={key}
      label={label}
      hint={reminderHint({ ...event, timing, now: new Date() })}
      errors={field.errors}
      selectProps={selectProps}
    >
      {ReminderTimingSchema.options.map((value) => (
        <option key={value} value={value}>
          {TIMING_LABEL[value]}
        </option>
      ))}
    </SelectField>
  );
}
