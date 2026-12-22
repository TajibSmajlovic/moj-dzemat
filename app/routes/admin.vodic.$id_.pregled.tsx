import { href } from "react-router";

import { VisibilityNote } from "#app/components/admin/visibility-note";
import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { BackLink } from "#app/components/ui/back-link";
import { adminUserContext } from "#app/features/auth/auth-context";
import { GuideArticle } from "#app/features/guides/components/guide-article";
import { adminGuideHref } from "#app/features/guides/guide-routes";
import { getAdminGuide } from "#app/features/guides/guides.server";
import { invariantResponse } from "#app/lib/invariant";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";

import type { Route } from "./+types/admin.vodic.$id_.pregled";

export function meta() {
  return buildNoindexMeta("Pregled upute · Admin", ROBOTS_NOINDEX_NOFOLLOW);
}

export async function loader({ context, params }: Route.LoaderArgs) {
  context.get(adminUserContext);
  const guide = await getAdminGuide(params.id);

  invariantResponse(guide, "Uputa nije pronađena.", { status: 404 });

  return { guide };
}

export default function AdminGuidePreview({ loaderData }: Route.ComponentProps) {
  const { guide } = loaderData;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <BackLink to={adminGuideHref(guide.id)} label="Nazad na uređivanje" />
        <span className="flex items-center gap-3">
          <VisibilityNote visibility={guide.visibility} />
          <span className="text-muted-foreground text-xs">Pregled sačuvane verzije</span>
        </span>
      </div>
      <GuideArticle guide={guide} />
    </main>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return (
    <SegmentErrorBoundary
      error={error}
      tone="admin"
      backTo={href("/admin/vodic")}
      backLabel="Nazad na vodič"
    />
  );
}
