import type { FieldMetadata } from "@conform-to/react";

import { Checkbox } from "#app/components/ui/checkbox";

/** An extra confirmation the form asks for only when a change needs one. */
export function ConfirmCheckbox({
  field,
  label,
}: {
  field: Pick<FieldMetadata, "id" | "name" | "errors" | "errorId">;
  label: string;
}) {
  const hasError = Boolean(field.errors?.length);

  return (
    <div className="border-destructive/40 bg-destructive/5 space-y-1.5 rounded-xl border p-3.5">
      <label
        htmlFor={field.id}
        className="flex min-h-10 cursor-pointer items-center gap-3 text-sm font-medium"
      >
        <Checkbox
          id={field.id}
          name={field.name}
          value="on"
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
