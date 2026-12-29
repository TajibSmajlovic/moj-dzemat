import { useSubmit } from "react-router";

import { RemoveButton } from "#app/components/forms/remove-button";
import { ProjectListIntents } from "#app/features/projects/admin/project-intents";
import { PROJECT_LIST_ACTION } from "#app/features/projects/project-routes";

type Props = { project: { id: string; name: string }; hasConfirmedAmount: boolean };

export function DeleteProject({ project: { id, name }, hasConfirmedAmount }: Props) {
  const submit = useSubmit();

  if (hasConfirmedAmount) {
    return (
      <p className="text-muted-foreground mr-auto w-full px-1 text-xs sm:w-auto">
        Projekat s potvrđenim iznosom ne može se obrisati, ali ga možete sakriti.
      </p>
    );
  }

  return (
    <RemoveButton
      label="Obriši projekat"
      title="Obrisati projekat?"
      description={
        <>
          Projekat <strong className="text-foreground">"{name}"</strong>, njegove faze i fotografije
          bit će trajno uklonjeni. Povezane objave ostaju. Ovu radnju nije moguće vratiti.
        </>
      }
      confirmLabel="Obriši projekat"
      onConfirm={() =>
        void submit(
          { intent: ProjectListIntents.Delete, id },
          { method: "post", action: PROJECT_LIST_ACTION },
        )
      }
    />
  );
}
