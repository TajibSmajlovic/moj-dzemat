import type { ComponentProps } from "react";

import { getInputProps, type FieldMetadata } from "@conform-to/react";

import { Field } from "#app/components/forms/field";
import { useOwnField } from "#app/components/forms/use-own-field";

type InputFieldProps = Pick<ComponentProps<"input">, "maxLength" | "max" | "inputMode"> & {
  label: string;
  field: FieldMetadata<unknown>;
  type: "text" | "tel" | "date" | "time";
  hint?: string;
};

/** A labelled input for a Conform field that needs nothing else. */
export function InputField({
  label,
  field: formField,
  type,
  hint,
  ...restrictions
}: InputFieldProps) {
  const field = useOwnField(formField);
  const { key, ...inputProps } = getInputProps(field, { type });

  return (
    <Field
      key={key}
      label={label}
      hint={hint}
      errors={field.errors}
      inputProps={{ ...inputProps, ...restrictions, autoComplete: "off" }}
    />
  );
}
