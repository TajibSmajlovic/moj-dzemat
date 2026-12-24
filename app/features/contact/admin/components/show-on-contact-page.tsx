import type { FieldMetadata } from "@conform-to/react";

import { Checkbox } from "#app/components/ui/checkbox";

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
