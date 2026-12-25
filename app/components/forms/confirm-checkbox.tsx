import { useEffect, useRef, useState } from "react";

import type { FieldMetadata } from "@conform-to/react";

import { FieldError } from "#app/components/forms/field-frame";
import { useOwnField } from "#app/components/forms/use-own-field";
import { Checkbox } from "#app/components/ui/checkbox";

/** An extra confirmation the form asks for only when a change needs one. */
export function ConfirmCheckbox({
  field: formField,
  label,
}: {
  field: FieldMetadata<unknown>;
  label: string;
}) {
  const field = useOwnField(formField);
  const hasError = Boolean(field.errors?.length);
  const frameRef = useRef<HTMLDivElement>(null);
  const [confirmed, setConfirmed] = useState(false);

  // Radix ticks its hidden input without an `input` event, so Conform would keep the error.
  useEffect(() => {
    if (confirmed) {
      frameRef.current
        ?.querySelector("input")
        ?.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }, [confirmed]);

  return (
    <div
      ref={frameRef}
      className="flex flex-col gap-1.5 pb-1"
      onFocus={(event) => {
        // After a refused save Conform focuses the hidden input, where Space would confirm unseen.
        if (event.target instanceof HTMLInputElement) {
          event.currentTarget.querySelector("button")?.focus();
        }
      }}
    >
      <label
        htmlFor={field.id}
        className="border-destructive/40 bg-destructive/5 flex min-h-17.5 cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-sm font-medium"
      >
        <Checkbox
          id={field.id}
          name={field.name}
          value="on"
          onCheckedChange={(checked) => setConfirmed(checked === true)}
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? field.errorId : undefined}
        />
        {label}
      </label>
      {hasError ? <FieldError id={field.errorId}>{field.errors?.[0]}</FieldError> : null}
    </div>
  );
}
