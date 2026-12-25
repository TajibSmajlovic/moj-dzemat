import { useEffect, useRef, useState } from "react";

import type { FieldMetadata } from "@conform-to/react";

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
      className="border-destructive/40 bg-destructive/5 space-y-1.5 rounded-xl border p-3.5"
    >
      <label
        htmlFor={field.id}
        className="flex min-h-10 cursor-pointer items-center gap-3 text-sm font-medium"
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
      {hasError ? (
        <p id={field.errorId} className="text-destructive text-xs">
          {field.errors?.[0]}
        </p>
      ) : null}
    </div>
  );
}
