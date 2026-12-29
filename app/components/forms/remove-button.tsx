import type { ReactNode } from "react";

import { Trash2 } from "lucide-react";

import { Button } from "#app/components/ui/button";
import { ConfirmAction } from "#app/components/ui/confirm-action";

type RemoveButtonProps = {
  /** On its own page the button names the record; a side panel already has it in the title. */
  label?: string;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: VoidFunction;
};

/** Deletes the record a form edits. Stands first in `FormActions`, away from the save button. */
export function RemoveButton({ label = "Obriši", ...question }: RemoveButtonProps) {
  return (
    <ConfirmAction {...question}>
      <Button type="button" variant="remove" className="mr-auto">
        <Trash2 aria-hidden="true" />
        {label}
      </Button>
    </ConfirmAction>
  );
}
