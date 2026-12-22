import { useField, type FieldMetadata } from "@conform-to/react";

/**
   Reads a field that came as a prop. If someone types while React is between
   the form and this component, Conform stops following a field read through the
   form, and its next error never shows. A component that follows the field itself
   has no such gap. The form needs a `FormProvider`.
 */
export function useOwnField<Schema, FormSchema extends Record<string, unknown>>({
  name,
  formId,
}: FieldMetadata<Schema, FormSchema>) {
  const [field] = useField<Schema, FormSchema>(name, { formId });

  return field;
}
