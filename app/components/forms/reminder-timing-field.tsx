import { getSelectProps, type FieldMetadata } from "@conform-to/react";

import { SelectField } from "#app/components/forms/select-field";
import { ReminderTimingSchema, type ReminderTiming } from "#app/lib/reminder";

const TIMING_LABEL: Record<ReminderTiming, string> = {
  none: "Bez podsjetnika",
  previous: "Dan ranije u 18:00",
  same: "Na dan događaja u 09:00",
};

/** Lets an editor choose when subscribers are reminded of an event. */
export function ReminderTimingField<FormSchema extends Record<string, unknown>>({
  label,
  hint,
  field,
  onTimingChange,
}: {
  label: string;
  hint?: string;
  field: FieldMetadata<ReminderTiming | undefined, FormSchema>;
  onTimingChange?: (timing: ReminderTiming) => void;
}) {
  const { key, ...selectProps } = getSelectProps(field);

  return (
    <SelectField
      key={key}
      label={label}
      hint={hint}
      errors={field.errors}
      selectProps={{
        ...selectProps,
        onChange: (event) =>
          onTimingChange?.(ReminderTimingSchema.parse(event.currentTarget.value)),
      }}
    >
      {ReminderTimingSchema.options.map((value) => (
        <option key={value} value={value}>
          {TIMING_LABEL[value]}
        </option>
      ))}
    </SelectField>
  );
}
