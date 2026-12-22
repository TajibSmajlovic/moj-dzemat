import { Link } from "react-router";

import { projectsHref } from "#app/features/projects/project-routes";
import {
  PROJECT_FILTERS,
  PROJECT_FILTER_LABEL,
  type ProjectFilter as Filter,
} from "#app/features/projects/project-status";
import { cn } from "#app/lib/cn";

export function ProjectFilter({ active }: { active: Filter }) {
  return (
    <nav aria-label="Filtriranje projekata" className="flex flex-wrap gap-2">
      {PROJECT_FILTERS.map((filter) => (
        <Link
          key={filter}
          to={projectsHref(filter)}
          preventScrollReset
          prefetch="intent"
          aria-current={filter === active ? "page" : undefined}
          className={cn(
            "focus-visible:ring-ring inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
            filter === active
              ? "bg-primary text-primary-foreground shadow-md"
              : "bg-muted hover:bg-accent hover:text-accent-foreground",
          )}
        >
          {PROJECT_FILTER_LABEL[filter]}
        </Link>
      ))}
    </nav>
  );
}
