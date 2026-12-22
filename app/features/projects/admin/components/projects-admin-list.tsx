import { useRef, type ReactNode } from "react";
import { href, Link, useFetcher } from "react-router";

import {
  Banknote,
  DraftingCompass,
  Ellipsis,
  ExternalLink,
  House,
  Pencil,
  Plus,
  ScanEye,
} from "lucide-react";

import { EmptyState } from "#app/components/empty-state";
import { Button } from "#app/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#app/components/ui/dropdown-menu";
import { ProjectVisibilityNote } from "#app/features/projects/admin/components/project-visibility-note";
import { useVisibilityChange } from "#app/features/projects/admin/components/visibility-button";
import type { AdminProjectRow } from "#app/features/projects/admin/project-admin.server";
import { ProjectListIntents } from "#app/features/projects/admin/project-intents";
import { ProgressBar } from "#app/features/projects/components/funding-summary";
import { ProjectCover } from "#app/features/projects/components/project-cover";
import { ProjectStatusBadge } from "#app/features/projects/components/project-status-badge";
import { formatKm, goalProgress } from "#app/features/projects/project-money";
import {
  adminProjectAmountHref,
  adminProjectHref,
  adminProjectPreviewHref,
  PROJECT_LIST_ACTION,
  projectHref,
} from "#app/features/projects/project-routes";
import { FUNDRAISING_LABEL } from "#app/features/projects/project-status";
import { formatDateShort } from "#app/lib/date";

type Props = {
  projects: AdminProjectRow[];
  newPostHref: (projectId: string) => string;
};

export function ProjectsAdminList({ projects, newPostHref }: Props) {
  if (projects.length === 0) {
    return (
      <EmptyState
        icon={DraftingCompass}
        heading="Još nema projekata"
        description="Projekat je stalna stranica za gradnju, obnovu ili akciju džemata. Na njoj ljudi prate faze, novosti i prikupljeni iznos. Za početak je dovoljan naziv."
        action={
          <Button asChild size="lg">
            <Link to={href("/admin/projekti/novi")}>
              <Plus className="h-5 w-5" aria-hidden="true" />
              Novi projekat
            </Link>
          </Button>
        }
      />
    );
  }

  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {projects.map((project) => (
        <li key={project.id} className="min-w-0">
          <ProjectRow project={project} newPostHref={newPostHref(project.id)} />
        </li>
      ))}
    </ul>
  );
}

/** The whole card opens the project. Its two frequent actions stay in view, the rest in a menu. */
function ProjectRow({ project, newPostHref }: { project: AdminProjectRow; newPostHref: string }) {
  const { id, name, visibility } = project;

  return (
    <article
      aria-label={name}
      className="border-border bg-card hover:border-primary/40 relative flex h-full min-w-0 flex-col rounded-2xl border p-4 shadow-sm transition-colors sm:p-5"
    >
      <div className="mb-4 flex items-start gap-4">
        <ProjectCover src={project.coverSrc} size="thumbnail" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg leading-tight font-semibold text-pretty wrap-anywhere">
            <Link
              to={adminProjectHref(id)}
              className="focus-visible:after:ring-ring after:absolute after:inset-0 after:rounded-2xl focus:outline-none focus-visible:after:ring-2"
            >
              {name}
            </Link>
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <ProjectStatusBadge status={project.status} />
            <ProjectVisibilityNote visibility={visibility} />
            {project.showOnHome ? (
              <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs font-medium">
                <House className="h-3.5 w-3.5" aria-hidden="true" />
                Na početnoj
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Aligned from the bottom: a name or a status on two lines must not move the rows below. */}
      <dl className="border-border/60 mt-auto grid grid-cols-2 gap-x-4 border-y text-sm">
        <Amount project={project} />
        <Detail label="Faza u toku">{activePhaseText(project.activePhases)}</Detail>
        <Detail label="Zadnja novost">
          {project.lastNewsOn ? formatDateShort(project.lastNewsOn) : "Još nema"}
        </Detail>
      </dl>

      {/* Above the link that covers the card. Small phones have no room for icons. */}
      <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2 max-[24rem]:gap-1.5 max-[24rem]:[&_a_svg]:hidden">
        {visibility === "draft" ? (
          <Button asChild className="min-h-11">
            <Link to={adminProjectHref(id)}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Dovrši nacrt
            </Link>
          </Button>
        ) : (
          <Button asChild className="min-h-11">
            <Link to={newPostHref}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Dodaj novost
            </Link>
          </Button>
        )}
        {project.fundraising === "none" ? null : (
          <Button asChild variant="outline" className="min-h-11">
            <Link to={adminProjectAmountHref(id)} preventScrollReset>
              <Banknote className="h-4 w-4" aria-hidden="true" />
              Novi iznos
            </Link>
          </Button>
        )}
        <ProjectMenu project={project} />
      </div>
    </article>
  );
}

function ProjectMenu({ project }: { project: AdminProjectRow }) {
  const { id, name, slug, visibility, showOnHome } = project;
  const fetcher = useFetcher();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const visibilityChange = useVisibilityChange(project, triggerRef);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={triggerRef}
            type="button"
            variant="ghost"
            className="text-muted-foreground -mr-3 ml-auto size-11"
            aria-label={`Više radnji za "${name}"`}
          >
            <Ellipsis className="h-5 w-5" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem asChild>
            {visibility === "published" ? (
              <Link to={projectHref(slug)}>
                <ExternalLink aria-hidden="true" />
                Javna stranica
              </Link>
            ) : (
              <Link to={adminProjectPreviewHref(id)}>
                <ScanEye aria-hidden="true" />
                Pregledaj
              </Link>
            )}
          </DropdownMenuItem>
          <DropdownMenuCheckboxItem
            checked={showOnHome}
            onCheckedChange={(checked) =>
              void fetcher.submit(
                {
                  intent: checked
                    ? ProjectListIntents.ShowOnHome
                    : ProjectListIntents.RemoveFromHome,
                  id,
                },
                { method: "post", action: PROJECT_LIST_ACTION },
              )
            }
          >
            <House aria-hidden="true" />
            Na početnoj stranici
          </DropdownMenuCheckboxItem>
          <DropdownMenuItem onSelect={visibilityChange.run}>
            <visibilityChange.Icon aria-hidden="true" />
            {visibilityChange.label}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {visibilityChange.dialog}
    </>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 py-3">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="mt-0.5 truncate font-medium">{children}</dd>
    </div>
  );
}

function activePhaseText([first, ...others]: string[]): string {
  if (!first) return "Nema";

  return others.length > 0 ? `${first} i još ${others.length}` : first;
}

/** Keeps its height without a bar or an amount, so the rows of neighboring cards line up. */
function Amount({ project: { fundraising, funding } }: { project: AdminProjectRow }) {
  return (
    <div className="border-border/60 col-span-2 min-h-20 border-b py-3">
      <dt className="text-muted-foreground text-xs">{amountLabel(fundraising, funding?.asOf)}</dt>
      <dd className="mt-0.5 font-medium tabular-nums">
        {fundraising === "none" ? (
          <span className="text-muted-foreground font-normal">Prikupljanje nije potrebno</span>
        ) : (
          <AmountWithGoal raised={funding?.raised ?? null} goal={funding?.goal ?? null} />
        )}
      </dd>
    </div>
  );
}

function amountLabel(
  fundraising: AdminProjectRow["fundraising"],
  asOf: Date | null | undefined,
): string {
  if (fundraising === "none") return "Prikupljeno";

  return [
    "Prikupljeno",
    asOf && formatDateShort(asOf),
    fundraising !== "active" && FUNDRAISING_LABEL[fundraising].toLowerCase(),
  ]
    .filter(Boolean)
    .join(" · ");
}

function AmountWithGoal({ raised, goal }: { raised: number | null; goal: number | null }) {
  if (raised === null) return "Iznos nije unesen";
  if (!goal) return formatKm(raised);

  const { label, barPercent } = goalProgress(raised, goal);

  return (
    <>
      {formatKm(raised)} od {formatKm(goal)} ({label})
      <ProgressBar percent={barPercent} className="mt-2 h-1.5" />
    </>
  );
}
