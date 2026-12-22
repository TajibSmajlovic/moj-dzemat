import { Form } from "react-router";

import { Trash2 } from "lucide-react";

import { Button } from "#app/components/ui/button";
import { ConfirmAction } from "#app/components/ui/confirm-action";
import { ProjectListIntents } from "#app/features/projects/admin/project-intents";
import { PROJECT_LIST_ACTION } from "#app/features/projects/project-routes";
import { IntentInput } from "#app/lib/intent";

const FORM_ID = "delete-project";

type Props = { project: { id: string; name: string }; hasConfirmedAmount: boolean };

/** Rare and final, so it stands under the form and not on the project list. */
export function DeleteProject({ project, hasConfirmedAmount }: Props) {
  if (hasConfirmedAmount) {
    return (
      <p className="text-muted-foreground px-1 text-sm">
        Projekat s potvrđenim iznosom ne može se obrisati, ali ga možete sakriti.
      </p>
    );
  }

  return (
    <Form id={FORM_ID} method="post" action={PROJECT_LIST_ACTION}>
      <IntentInput intent={ProjectListIntents.Delete} />
      <input type="hidden" name="id" value={project.id} />
      <ConfirmAction
        form={FORM_ID}
        title="Obrisati projekat?"
        description={
          <>
            Projekat <strong className="text-foreground">"{project.name}"</strong>, njegove faze i
            fotografije bit će trajno uklonjeni. Povezane objave ostaju. Ovu radnju nije moguće
            vratiti.
          </>
        }
        confirmLabel="Obriši projekat"
      >
        <Button type="button" variant="remove" className="min-h-11">
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Obriši projekat
        </Button>
      </ConfirmAction>
    </Form>
  );
}
