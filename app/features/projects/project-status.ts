/**
   The four independent settings of a project. Publication, work and
   fundraising never imply one another: a project can collect money before
   work starts, and work can go on after collecting ends.
 */

export const PROJECT_STATUSES = ["preparing", "active", "paused", "completed"] as const;
export const PROJECT_FUNDRAISING = ["none", "active", "paused", "ended"] as const;
export const PHASE_STATUSES = ["planned", "active", "completed"] as const;

export type ProjectVisibility = "draft" | "published" | "hidden";
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type ProjectFundraising = (typeof PROJECT_FUNDRAISING)[number];
export type PhaseStatus = (typeof PHASE_STATUSES)[number];

export const VISIBILITY_LABEL: Record<ProjectVisibility, string> = {
  draft: "Nacrt",
  published: "Objavljeno",
  hidden: "Sakriveno",
};

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  preparing: "U pripremi",
  active: "U toku",
  paused: "Privremeno obustavljen",
  completed: "Završen",
};

export const FUNDRAISING_LABEL: Record<ProjectFundraising, string> = {
  none: "Nije potrebno",
  active: "Aktivno",
  paused: "Obustavljeno",
  ended: "Završeno",
};

export const PHASE_STATUS_LABEL: Record<PhaseStatus, string> = {
  planned: "Planirano",
  active: "U toku",
  completed: "Završeno",
};

/** Work under way comes first and finished projects last. */
const LIST_ORDER: Record<ProjectStatus, number> = {
  active: 0,
  preparing: 1,
  paused: 2,
  completed: 3,
};

type ListedProject = { status: ProjectStatus; lastNewsOn: Date | null; createdAt: Date };

function compareProjects(left: ListedProject, right: ListedProject): number {
  return (
    LIST_ORDER[left.status] - LIST_ORDER[right.status] ||
    (right.lastNewsOn?.getTime() ?? 0) - (left.lastNewsOn?.getTime() ?? 0) ||
    right.createdAt.getTime() - left.createdAt.getTime()
  );
}

export function sortProjects<T extends ListedProject>(projects: readonly T[]): T[] {
  const sorted = [...projects];

  sorted.sort(compareProjects);

  return sorted;
}

export const PROJECT_FILTERS = ["svi", "aktivni", "zavrseni"] as const;

export type ProjectFilter = (typeof PROJECT_FILTERS)[number];

export const PROJECT_FILTER_LABEL: Record<ProjectFilter, string> = {
  svi: "Svi",
  aktivni: "Aktivni",
  zavrseni: "Završeni",
};

export function parseProjectFilter(value: string | null): ProjectFilter {
  return PROJECT_FILTERS.find((filter) => filter === value) ?? "svi";
}

/** Every project that is not finished counts as active, so none drops out of the filters. */
export function matchesFilter(status: ProjectStatus, filter: ProjectFilter): boolean {
  return filter === "svi" || (filter === "zavrseni") === (status === "completed");
}
