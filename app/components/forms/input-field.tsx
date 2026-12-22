import { getInputProps, type FieldMetadata } from "@conform-to/react";

import { Field } from "#app/components/forms/field";
import { useOwnField } from "#app/components/forms/use-own-field";

type InputFieldProps = {
  label: string;
  field: FieldMetadata<unknown>;
  type: "text" | "tel" | "date" | "time";
  maxLength?: number;
  hint?: string;
};

/** A labelled input for a Conform field that needs nothing else. */
export function InputField({ label, field: formField, type, maxLength, hint }: InputFieldProps) {
  const field = useOwnField(formField);
  const { key, ...inputProps } = getInputProps(field, { type });

  return (
    <Field
      key={key}
      label={label}
      hint={hint}
      errors={field.errors}
      inputProps={{ ...inputProps, maxLength, autoComplete: "off" }}
    />
  );
}
