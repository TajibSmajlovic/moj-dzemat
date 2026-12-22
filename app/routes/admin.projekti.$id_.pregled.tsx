import { href, Link } from "react-router";

import { ExternalLink, Pencil } from "lucide-react";

import { ProjectPage } from "#app/components/layout/project-page";
import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { BackLink } from "#app/components/ui/back-link";
import { Button } from "#app/components/ui/button";
import { adminUserContext } from "#app/features/auth/auth-context";
import { publicBankAccount } from "#app/features/contact/contact";
import { getCommunityInfo } from "#app/features/contact/contact.server";
import { getProjectPosts } from "#app/features/posts/public-posts.server";
import { ProjectVisibilityNote } from "#app/features/projects/admin/components/project-visibility-note";
import { VisibilityButton } from "#app/features/projects/admin/components/visibility-button";
import { getAdminProjectHeader } from "#app/features/projects/admin/project-admin.server";
import { adminProjectHref, projectHref } from "#app/features/projects/project-routes";
import { getProjectPreview } from "#app/features/projects/public-projects.server";
import { invariantResponse } from "#app/lib/invariant";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";

import type { Route } from "./+types/admin.projekti.$id_.pregled";

export function meta() {
  return buildNoindexMeta("Pregled projekta · Admin", ROBOTS_NOINDEX_NOFOLLOW);
}

export async function loader({ context, params }: Route.LoaderArgs) {
  context.get(adminUserContext);

  const communityAccount = publicBankAccount(await getCommunityInfo());
  const [header, project, posts] = await Promise.all([
    getAdminProjectHeader(params.id),
    getProjectPreview(params.id, communityAccount),
    getProjectPosts(params.id),
  ]);

  invariantResponse(header && project, "Projekat nije pronađen.", { status: 404 });

  return { header, project, posts };
}

export default function AdminProjectPreview({ loaderData }: Route.ComponentProps) {
  const { header, project, posts } = loaderData;
  const { visibility } = header;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6">
        <BackLink to={adminProjectHref(project.id)} label="Nazad na uređivanje" />
      </div>

      <div className="border-border bg-card mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <ProjectVisibilityNote visibility={visibility} />
          <span className="text-muted-foreground text-xs">Pregled sačuvane verzije</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="min-h-11">
            {visibility === "published" ? (
              <Link to={projectHref(project.slug)}>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Javna stranica
              </Link>
            ) : (
              <Link to={adminProjectHref(project.id)}>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Uredi
              </Link>
            )}
          </Button>
          <VisibilityButton {...header} />
        </div>
      </div>

      <ProjectPage project={project} posts={posts} />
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
