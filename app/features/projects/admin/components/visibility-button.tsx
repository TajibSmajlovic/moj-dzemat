import { href, useFetcher } from "react-router";

import { Eye, EyeOff } from "lucide-react";

import { Button } from "#app/components/ui/button";
import { ConfirmAction } from "#app/components/ui/confirm-action";
import { useFetcherToast } from "#app/components/ui/sonner";
import { ProjectListIntents } from "#app/features/projects/admin/project-intents";
import type { ProjectVisibility } from "#app/features/projects/project-status";
import { IntentInput } from "#app/lib/intent";

/** The project list route handles every change to a project as a whole. */
const PROJECT_LIST_ACTION = `${href("/admin/projekti")}?index`;

export function VisibilityButton({
  id,
  visibility,
}: {
  id: string;
  visibility: ProjectVisibility;
}) {
  const fetcher = useFetcher();
  const pending = fetcher.state !== "idle";

  useFetcherToast(fetcher);

  if (visibility === "published") {
    return (
      <ConfirmAction
        title="Sakriti projekat?"
        description="Stranica projekta, njeni linkovi i podaci za uplatu više neće biti dostupni posjetiocima. Povezane objave ostaju objavljene."
        confirmLabel="Sakrij projekat"
        onConfirm={() =>
          void fetcher.submit(
            { intent: ProjectListIntents.Hide, id },
            { method: "post", action: PROJECT_LIST_ACTION },
          )
        }
      >
        <Button type="button" variant="outline" className="min-h-11 gap-2" disabled={pending}>
          <EyeOff className="h-4 w-4" aria-hidden="true" />
          Sakrij
        </Button>
      </ConfirmAction>
    );
  }

  return (
    <fetcher.Form method="post" action={PROJECT_LIST_ACTION}>
      <IntentInput intent={ProjectListIntents.Publish} />
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="outline" className="min-h-11 gap-2" disabled={pending}>
        <Eye className="h-4 w-4" aria-hidden="true" />
        {visibility === "hidden" ? "Ponovo objavi" : "Objavi"}
      </Button>
    </fetcher.Form>
  );
}
