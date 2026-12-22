import { href, Link, NavLink, Outlet } from "react-router";

import { ExternalLink, QrCode, ScanEye } from "lucide-react";

import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { BackLink } from "#app/components/ui/back-link";
import { Button } from "#app/components/ui/button";
import { adminUserContext } from "#app/features/auth/auth-context";
import { DraftChecklist } from "#app/features/projects/admin/components/draft-checklist";
import { ProjectVisibilityNote } from "#app/features/projects/admin/components/project-visibility-note";
import { VisibilityButton } from "#app/features/projects/admin/components/visibility-button";
import { WorkStatus } from "#app/features/projects/admin/components/work-status";
import { getAdminProjectHeader } from "#app/features/projects/admin/project-admin.server";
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

/** Only what editors change. The preview and the QR code are actions beside the name. */
const PAGES = [
  { label: "Osnovno", to: adminProjectHref },
  { label: "Faze", to: adminProjectPhasesHref },
  { label: "Prikupljanje", to: adminProjectFundingHref },
  { label: "Novosti", to: adminProjectPostsHref },
  { label: "Fotografije", to: adminProjectPhotosHref },
];

export default function AdminProject({ loaderData }: Route.ComponentProps) {
  const { project } = loaderData;
  const isPublic = project.visibility === "published";

  return (
    <main className="mx-auto max-w-4xl px-3 py-6 sm:px-4 sm:py-8">
      <div className="mb-6 space-y-5">
        <BackLink to={href("/admin/projekti")} label="Nazad na projekte" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <h1 className="font-display text-foreground text-2xl font-semibold wrap-anywhere">
              {project.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <WorkStatus id={project.id} status={project.status} />
              <ProjectVisibilityNote visibility={project.visibility} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {isPublic ? (
              <>
                <Button asChild variant="outline" className="min-h-11">
                  <Link to={projectHref(project.slug)}>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    Javna stranica
                  </Link>
                </Button>
                <Button asChild variant="outline" className="min-h-11">
                  <Link to={adminProjectQrHref(project.id)}>
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                    QR kod
                  </Link>
                </Button>
              </>
            ) : (
              <Button asChild variant="outline" className="min-h-11">
                <Link to={adminProjectPreviewHref(project.id)}>
                  <ScanEye className="h-4 w-4" aria-hidden="true" />
                  Pregledaj
                </Link>
              </Button>
            )}
            <VisibilityButton {...project} />
          </div>
        </div>

        {project.visibility === "draft" ? (
          <DraftChecklist projectId={project.id} has={project.has} />
        ) : null}

        <nav
          aria-label="Dijelovi projekta"
          className="border-border flex justify-between gap-2.5 overflow-x-auto border-b sm:justify-start sm:gap-7"
        >
          {PAGES.map(({ label, to }) => (
            <NavLink
              key={label}
              to={to(project.id)}
              end
              className={({ isActive }) =>
                cn(
                  "focus-visible:ring-ring inline-flex min-h-11 shrink-0 items-center border-b-2 px-0.5 text-sm transition-colors focus:outline-none focus-visible:rounded-md focus-visible:ring-2 focus-visible:ring-inset",
                  isActive
                    ? "border-primary text-foreground font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:border-border border-transparent font-medium",
                )
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </div>

      <Outlet />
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
