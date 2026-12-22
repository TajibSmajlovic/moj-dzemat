import type { ComponentType, ReactNode } from "react";
import type { FormProps } from "react-router";

import type { FieldMetadata } from "@conform-to/react";

import { EditorForm } from "#app/components/forms/editor-form";
import { FormActions } from "#app/components/forms/form-actions";
import { Button } from "#app/components/ui/button";
import { Checkbox } from "#app/components/ui/checkbox";

type ContactPanelFormProps = FormProps & {
  /** `EditorForm` protects unsaved text on its own page; another page passes a fetcher's form. */
  Form?: ComponentType<FormProps>;
  submitting: boolean;
  onCancel: VoidFunction;
  removal?: ReactNode;
};

/** The frame of every form in the side panel of the contact page. */
export function ContactPanelForm({
  Form = EditorForm,
  submitting,
  onCancel,
  removal,
  children,
  ...formProps
}: ContactPanelFormProps) {
  return (
    <Form method="post" {...formProps} className="flex h-full flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">{children}</div>
      <FormActions sticky>
        {removal}
        <Button type="button" variant="ghost" className="min-h-11" onClick={onCancel}>
          Odustani
        </Button>
        <Button type="submit" className="min-h-11" disabled={submitting}>
          {submitting ? "Spremanje…" : "Sačuvaj"}
        </Button>
      </FormActions>
    </Form>
  );
}

export function ShowOnContactPage({ field }: { field: FieldMetadata<unknown> }) {
  return (
    <label
      htmlFor={field.id}
      className="border-border/70 flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-sm font-medium"
    >
      <Checkbox
        id={field.id}
        name={field.name}
        value="on"
        defaultChecked={field.initialValue === "on"}
      />
      Prikaži na stranici Kontakt
    </label>
  );
}
