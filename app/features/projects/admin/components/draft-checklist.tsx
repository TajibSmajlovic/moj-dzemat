import { Link } from "react-router";

import { Circle, CircleCheck } from "lucide-react";

import { Alert } from "#app/components/ui/alert";
import { PROJECT_FORM_ID } from "#app/features/projects/admin/components/project-form";
import { adminProjectHref, adminProjectPhotosHref } from "#app/features/projects/project-routes";

type Props = {
  projectId: string;
  /** What the saved draft already has. */
  has: { summary: boolean; body: boolean; cover: boolean };
};

/** Says what a draft still needs, before publishing fails on it. */
export function DraftChecklist({ projectId, has }: Props) {
  const basics = adminProjectHref(projectId);
  const items = [
    { label: "Kratak opis", done: has.summary, to: `${basics}#${PROJECT_FORM_ID}-summary` },
    { label: "O projektu", done: has.body, to: `${basics}#${PROJECT_FORM_ID}-body` },
    {
      label: "Naslovna fotografija",
      done: has.cover,
      to: adminProjectPhotosHref(projectId),
      optional: true,
    },
  ];
  const ready = has.summary && has.body;

  return (
    <Alert variant="warning" role="region" aria-labelledby="draft-checklist-heading">
      <div className="col-start-2">
        <h2 id="draft-checklist-heading" className="font-sans font-semibold">
          {ready ? "Nacrt se može objaviti" : "Prije objave"}
        </h2>
        <ul className="mt-1 flex flex-wrap gap-x-8">
          {items.map(({ label, done, to, optional }) => (
            <li key={label} className="flex min-h-9 items-center gap-2">
              {done ? (
                <CircleCheck className="text-primary h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="text-muted-foreground h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              {done ? (
                <span>
                  {label}
                  <span className="sr-only"> je unesen</span>
                </span>
              ) : (
                <Link to={to} className="font-medium underline underline-offset-4">
                  {label}
                </Link>
              )}
              {done ? null : (
                <span className="text-muted-foreground text-xs">
                  {optional ? "preporučeno" : "obavezno"}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Alert>
  );
}
