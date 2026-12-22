import { href, Link, NavLink, Outlet } from "react-router";

import { ExternalLink } from "lucide-react";

import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { BackLink } from "#app/components/ui/back-link";
import { Button } from "#app/components/ui/button";
import { adminUserContext } from "#app/features/auth/auth-context";
import { ProjectVisibilityBadge } from "#app/features/projects/admin/components/project-visibility-badge";
import { VisibilityButton } from "#app/features/projects/admin/components/visibility-button";
import { getAdminProjectHeader } from "#app/features/projects/admin/project-admin.server";
import { ProjectStatusBadge } from "#app/features/projects/components/project-status-badge";
import {
  adminProjectFundingHref,
  adminProjectHref,
  adminProjectPhasesHref,
  adminProjectPhotosHref,
  adminProjectPostsHref,
  adminProjectPreviewHref,
  adminProjectQrHref,
  projectHref,
} from "#app/features/projects/project-routes";
import { cn } from "#app/lib/cn";
import { invariantResponse } from "#app/lib/invariant";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";

import type { Route } from "./+types/admin.projekti.$id";

export function meta({ loaderData }: Route.MetaArgs) {
  return buildNoindexMeta(
    loaderData ? `${loaderData.project.name} · Admin` : "Projekat · Admin",
    ROBOTS_NOINDEX_NOFOLLOW,
  );
}

export async function loader({ context, params }: Route.LoaderArgs) {
  context.get(adminUserContext);

  const project = await getAdminProjectHeader(params.id);

  invariantResponse(project, "Projekat nije pronađen.", { status: 404 });

  return { project };
}

const PAGES = [
  { label: "Osnovno", to: adminProjectHref },
  { label: "Faze", to: adminProjectPhasesHref },
  { label: "Prikupljanje", to: adminProjectFundingHref },
  { label: "Novosti", to: adminProjectPostsHref },
  { label: "Fotografije", to: adminProjectPhotosHref },
  { label: "QR kod", to: adminProjectQrHref },
  { label: "Pregled", to: adminProjectPreviewHref },
];

export default function AdminProject({ loaderData }: Route.ComponentProps) {
  const { project } = loaderData;

  return (
    <main className="mx-auto max-w-4xl px-3 py-6 sm:px-4 sm:py-8 print:p-0">
      <div className="mb-6 space-y-4 print:hidden">
        <BackLink to={href("/admin/projekti")} label="Nazad na projekte" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <h1 className="font-display text-foreground text-2xl font-semibold wrap-anywhere">
              {project.name}
            </h1>
            <div className="flex flex-wrap gap-2">
              <ProjectVisibilityBadge visibility={project.visibility} />
              <ProjectStatusBadge status={project.status} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {project.visibility === "published" ? (
              <Button asChild variant="outline" className="min-h-11 gap-2">
                <Link to={projectHref(project.slug)}>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Javna stranica
                </Link>
              </Button>
            ) : null}
            <VisibilityButton id={project.id} visibility={project.visibility} />
          </div>
        </div>

        <nav aria-label="Dijelovi projekta" className="flex flex-wrap gap-1.5">
          {PAGES.map(({ label, to }) => (
            <NavLink
              key={label}
              to={to(project.id)}
              end
              className={({ isActive }) =>
                cn(
                  "focus-visible:ring-ring inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2",
                  isActive ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-accent",
                )
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </div>

      <Outlet context={project} />
    </main>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return (
    <SegmentErrorBoundary
      error={error}
      tone="admin"
      backTo={href("/admin/projekti")}
      backLabel="Nazad na listu projekata"
    />
  );
}
