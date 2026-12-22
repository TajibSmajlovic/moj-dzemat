import { useState, type RefObject } from "react";
import { useFetcher } from "react-router";

import { Eye, EyeOff } from "lucide-react";

import { Button } from "#app/components/ui/button";
import { ConfirmDialog } from "#app/components/ui/confirm-action";
import { ProjectListIntents } from "#app/features/projects/admin/project-intents";
import { PROJECT_LIST_ACTION, projectHref } from "#app/features/projects/project-routes";
import type { ProjectVisibility } from "#app/features/projects/project-status";

const CHANGE = {
  draft: { label: "Objavi", Icon: Eye },
  hidden: { label: "Ponovo objavi", Icon: Eye },
  published: { label: "Sakrij", Icon: EyeOff },
} as const satisfies Record<ProjectVisibility, unknown>;

type ProjectVisibilityState = {
  id: string;
  slug: string;
  visibility: ProjectVisibility;
  /** Has the texts publishing needs. */
  isReady: boolean;
};

const HIDE = {
  title: "Sakriti projekat?",
  description:
    "Stranica projekta, njeni linkovi i podaci za uplatu više neće biti dostupni posjetiocima. Povezane objave ostaju objavljene.",
  confirmLabel: "Sakrij projekat",
} as const;

/** Asks before hiding, and before the first publication, which fixes the address for good. */
export function useVisibilityChange(
  { id, slug, visibility, isReady }: ProjectVisibilityState,
  returnFocusRef?: RefObject<HTMLElement | null>,
) {
  const fetcher = useFetcher();
  const [asking, setAsking] = useState(false);
  // Kept apart from `visibility`, which changes while the answered question is still closing.
  const [publishing, setPublishing] = useState(false);
  const submit = (intent: string) =>
    void fetcher.submit({ intent, id }, { method: "post", action: PROJECT_LIST_ACTION });

  const question = publishing
    ? ({
        tone: "default",
        title: "Objaviti projekat?",
        description: `Projekat postaje vidljiv svima, a njegova adresa ${projectHref(slug)} više se ne mijenja, ni kad promijenite naziv.`,
        confirmLabel: "Objavi projekat",
      } as const)
    : HIDE;

  return {
    ...CHANGE[visibility],
    pending: fetcher.state !== "idle",
    run: () => {
      // The server explains what an unfinished draft still needs.
      if (visibility === "hidden" || (visibility === "draft" && !isReady)) {
        submit(ProjectListIntents.Publish);

        return;
      }

      setPublishing(visibility === "draft");
      setAsking(true);
    },
    dialog: (
      <ConfirmDialog
        {...question}
        open={asking}
        onOpenChange={setAsking}
        returnFocusRef={returnFocusRef}
        onConfirm={() => submit(publishing ? ProjectListIntents.Publish : ProjectListIntents.Hide)}
      />
    ),
  };
}

export function VisibilityButton(project: ProjectVisibilityState) {
  const { label, Icon, pending, run, dialog } = useVisibilityChange(project);

  return (
    <>
      <Button
        type="button"
        variant={project.visibility === "published" ? "outline" : "default"}
        className="min-h-11"
        disabled={pending}
        onClick={run}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
        {label}
      </Button>
      {dialog}
    </>
  );
}
