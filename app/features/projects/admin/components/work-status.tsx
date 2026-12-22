import { useFetcher } from "react-router";

import { StatusMenu } from "#app/features/projects/admin/components/status-menu";
import { ProjectListIntents } from "#app/features/projects/admin/project-intents";
import {
  PROJECT_STATUS_ICON,
  PROJECT_STATUS_STYLE,
} from "#app/features/projects/components/project-status-badge";
import { PROJECT_LIST_ACTION } from "#app/features/projects/project-routes";
import {
  PROJECT_STATUSES,
  PROJECT_STATUS_LABEL,
  type ProjectStatus,
} from "#app/features/projects/project-status";

const MEANING: Record<ProjectStatus, string> = {
  preparing: "Dogovori, dozvole i ponude, prije početka radova.",
  active: "Radovi su počeli.",
  paused: "Radovi trenutno stoje, a nastavit će se.",
  completed: "Projekat prelazi među završene.",
};

const OPTIONS = PROJECT_STATUSES.map((value) => ({
  value,
  label: PROJECT_STATUS_LABEL[value],
  description: MEANING[value],
  Icon: PROJECT_STATUS_ICON[value],
  className: PROJECT_STATUS_STYLE[value],
}));

/** Beside the project name on every tab, so an update needs no form and no scrolling. */
export function WorkStatus({ id, status }: { id: string; status: ProjectStatus }) {
  const fetcher = useFetcher();
  const requested = fetcher.formData?.get("status");

  return (
    <StatusMenu
      label="Status radova"
      options={OPTIONS}
      value={PROJECT_STATUSES.find((value) => value === requested) ?? status}
      onChange={(next) =>
        void fetcher.submit(
          { intent: ProjectListIntents.SetStatus, id, status: next },
          { method: "post", action: PROJECT_LIST_ACTION },
        )
      }
    />
  );
}
