import { FilterLink } from "#app/components/filter-link";
import { projectsHref } from "#app/features/projects/project-routes";
import {
  PROJECT_FILTERS,
  PROJECT_FILTER_LABEL,
  type ProjectFilter as Filter,
} from "#app/features/projects/project-status";

export function ProjectFilter({ active }: { active: Filter }) {
  return (
    <nav aria-label="Filtriranje projekata" className="flex flex-wrap gap-2">
      {PROJECT_FILTERS.map((filter) => (
        <FilterLink key={filter} to={projectsHref(filter)} active={filter === active}>
          {PROJECT_FILTER_LABEL[filter]}
        </FilterLink>
      ))}
    </nav>
  );
}
