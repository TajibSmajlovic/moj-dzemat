import type { ReactNode } from "react";
import { href, Link } from "react-router";

import { Banknote, House, ListChecks, Newspaper, Pencil } from "lucide-react";

import { DeleteRecordButton } from "#app/components/admin/delete-record-button";
import { EmptyState } from "#app/components/admin/empty-state";
import { IconActionButton } from "#app/components/admin/icon-action-button";
import { OptimisticToggleIconButton } from "#app/components/admin/optimistic-toggle-button";
import { Button } from "#app/components/ui/button";
import { ProjectVisibilityBadge } from "#app/features/projects/admin/components/project-visibility-badge";
import { VisibilityButton } from "#app/features/projects/admin/components/visibility-button";
import type { AdminProjectRow } from "#app/features/projects/admin/project-admin.server";
import { ProjectListIntents } from "#app/features/projects/admin/project-intents";
import { ProjectStatusBadge } from "#app/features/projects/components/project-status-badge";
import { formatKm, goalProgress } from "#app/features/projects/project-money";
import {
  adminProjectAmountHref,
  adminProjectHref,
  adminProjectPhasesHref,
} from "#app/features/projects/project-routes";
import { FUNDRAISING_LABEL } from "#app/features/projects/project-status";
import { cn } from "#app/lib/cn";
import { formatDateShort, formatYmdLong, dateToYmd } from "#app/lib/date";

type Props = {
  projects: AdminProjectRow[];
  deletingId: string | null;
  newPostHref: (projectId: string) => string;
};

export function ProjectsAdminList({ projects, deletingId, newPostHref }: Props) {
  if (projects.length === 0) {
    return (
      <EmptyState>
        <p className="text-muted-foreground">
          Još nema projekata.{" "}
          <Link
            to={href("/admin/projekti/novi")}
            className="text-primary font-medium hover:underline"
          >
            Dodajte prvi projekat
          </Link>
          .
        </p>
      </EmptyState>
    );
  }

  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {projects.map((project) => (
        <li key={project.id} className="min-w-0">
          <ProjectRow
            project={project}
            deleting={deletingId === project.id}
            newPostHref={newPostHref(project.id)}
          />
        </li>
      ))}
    </ul>
  );
}

function ProjectRow({
  project,
  deleting,
  newPostHref,
}: {
  project: AdminProjectRow;
  deleting: boolean;
  newPostHref: string;
}) {
  return (
    <article
      aria-label={project.name}
      className={cn(
        "border-border bg-card flex h-full min-w-0 flex-col rounded-2xl border p-4 shadow-sm sm:p-5",
        deleting && "opacity-50",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <ProjectVisibilityBadge visibility={project.visibility} />
        <ProjectStatusBadge status={project.status} />
      </div>

      <h2 className="mt-3 min-w-0">
        <Link
          to={adminProjectHref(project.id)}
          className="font-display hover:text-primary text-lg leading-tight font-semibold text-pretty wrap-anywhere transition-colors"
        >
          {project.name}
        </Link>
      </h2>

      <dl className="text-muted-foreground mt-3 grid gap-1.5 text-sm">
        <Detail label="Prikupljanje">{FUNDRAISING_LABEL[project.fundraising]}</Detail>
        {project.fundraising === "none" ? null : (
          <Detail label="Stanje">
            <AmountSummary funding={project.funding} />
          </Detail>
        )}
        <Detail label="Zadnja novost">
          {project.lastNewsOn ? formatDateShort(project.lastNewsOn) : "Još nema"}
        </Detail>
      </dl>

      <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-2">
        <Button asChild className="min-h-11 gap-2">
          <Link to={newPostHref}>
            <Newspaper className="h-4 w-4" aria-hidden="true" />
            Dodaj novost
          </Link>
        </Button>
        {project.fundraising === "none" ? null : (
          <Button asChild variant="outline" className="min-h-11 gap-2">
            <Link to={adminProjectAmountHref(project.id)} preventScrollReset>
              <Banknote className="h-4 w-4" aria-hidden="true" />
              Novi iznos
            </Link>
          </Button>
        )}
      </div>

      <div className="border-border/60 mt-4 flex flex-wrap items-center gap-1 border-t pt-3">
        <VisibilityButton id={project.id} visibility={project.visibility} />
        <div className="ml-auto flex items-center gap-1">
          <OptimisticToggleIconButton
            intent={ProjectListIntents.ToggleHome}
            id={project.id}
            active={project.showOnHome}
            tone="primary"
            activeLabel="Ukloni s početne stranice"
            inactiveLabel="Prikaži na početnoj stranici"
            activeIcon={<House className="h-4 w-4" aria-hidden="true" />}
            className="size-11"
          />
          <IconActionButton label="Faze" tone="primary" className="size-11" asChild>
            <Link to={adminProjectPhasesHref(project.id)}>
              <ListChecks className="h-4 w-4" aria-hidden="true" />
            </Link>
          </IconActionButton>
          <IconActionButton label="Uredi" tone="primary" className="size-11" asChild>
            <Link to={adminProjectHref(project.id)}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </Link>
          </IconActionButton>
          {project.hasConfirmedAmount ? null : (
            <DeleteRecordButton
              id={project.id}
              formIdPrefix="delete-project"
              intent={ProjectListIntents.Delete}
              title="Obrisati projekat?"
              description={
                <>
                  Projekat <strong className="text-foreground">"{project.name}"</strong>, njegove
                  faze i fotografije bit će trajno uklonjeni. Povezane objave ostaju. Ovu radnju
                  nije moguće vratiti.
                </>
              }
              confirmLabel="Obriši projekat"
              iconLabel={`Obriši "${project.name}"`}
              className="size-11"
            />
          )}
        </div>
      </div>
    </article>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-x-2">
      <dt>{label}:</dt>
      <dd className="text-foreground font-medium">{children}</dd>
    </div>
  );
}

function AmountSummary({ funding }: { funding: AdminProjectRow["funding"] }) {
  const { raised = null, goal = null, asOf = null } = funding ?? {};

  if (raised === null || asOf === null) return "Iznos nije unesen";

  return (
    <>
      {formatKm(raised)}
      {goal ? ` od ${formatKm(goal)} (${goalProgress(raised, goal).label})` : null}
      <span className="text-muted-foreground block font-normal">
        na dan {formatYmdLong(dateToYmd(asOf))}
      </span>
    </>
  );
}
