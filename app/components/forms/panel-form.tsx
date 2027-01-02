import type { ComponentType, ReactNode } from "react";
import type { FormProps } from "react-router";

import { EditorForm } from "#app/components/forms/editor-form";
import { FormActions } from "#app/components/forms/form-actions";
import { Alert, AlertDescription } from "#app/components/ui/alert";
import { Button } from "#app/components/ui/button";

export type PanelFormProps = FormProps & {
  /** `EditorForm` protects unsaved text on its own page; another page passes a fetcher's form. */
  Form?: ComponentType<FormProps>;
  submitting: boolean;
  submitLabel?: string;
  submitVariant?: "default" | "destructive";
  onCancel: VoidFunction;
  removal?: ReactNode;
  /** Why the server refused the whole form. */
  refusal?: string;
};

/** The fields scroll while the form actions stay in reach. */
export function PanelForm({
  Form = EditorForm,
  submitting,
  submitLabel = "Sačuvaj",
  submitVariant,
  onCancel,
  removal,
  refusal,
  children,
  ...formProps
}: PanelFormProps) {
  return (
    <Form method="post" {...formProps} className="flex h-full flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">{children}</div>
      {refusal ? (
        // Beside the buttons, so it shows however far the fields are scrolled.
        <div className="px-5 pb-4">
          <Alert variant="destructive">
            <AlertDescription>{refusal}</AlertDescription>
          </Alert>
        </div>
      ) : null}
      <FormActions>
        {removal}
        <Button type="button" variant="ghost" onClick={onCancel}>
          Odustani
        </Button>
        <Button type="submit" variant={submitVariant} disabled={submitting}>
          {submitting ? "Čuvanje…" : submitLabel}
        </Button>
      </FormActions>
    </Form>
  );
}
