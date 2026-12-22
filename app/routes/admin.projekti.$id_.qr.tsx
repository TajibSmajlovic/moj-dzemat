import { href } from "react-router";

import { QrCode } from "lucide-react";

import { EmptyState } from "#app/components/empty-state";
import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { Alert, AlertDescription } from "#app/components/ui/alert";
import { BackLink } from "#app/components/ui/back-link";
import { adminUserContext } from "#app/features/auth/auth-context";
import { ProjectQrPoster } from "#app/features/projects/admin/components/project-qr-poster";
import { getAdminProjectHeader } from "#app/features/projects/admin/project-admin.server";
import { qrCodeSvg } from "#app/features/projects/admin/project-qr.server";
import { adminProjectHref, projectHref } from "#app/features/projects/project-routes";
import { invariantResponse } from "#app/lib/invariant";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";
import { absoluteUrl } from "#app/lib/url";
import { env } from "#app/server/env.server";

import type { Route } from "./+types/admin.projekti.$id_.qr";

export function meta() {
  return buildNoindexMeta("QR kod projekta · Admin", ROBOTS_NOINDEX_NOFOLLOW);
}

export async function loader({ context, params }: Route.LoaderArgs) {
  context.get(adminUserContext);

  const project = await getAdminProjectHeader(params.id);

  invariantResponse(project, "Projekat nije pronađen.", { status: 404 });

  // The address of a draft can still change, so a code for it could end up on paper and dead.
  if (project.visibility === "draft") return { id: project.id, poster: null, isPublic: false };

  const url = absoluteUrl(env().APP_URL, projectHref(project.slug));

  return {
    id: project.id,
    poster: { name: project.name, slug: project.slug, url, svg: qrCodeSvg(url) },
    isPublic: project.visibility === "published",
  };
}

export default function AdminProjectQr({ loaderData }: Route.ComponentProps) {
  const { id, poster, isPublic } = loaderData;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 print:p-0">
      <h1 className="sr-only">QR kod projekta</h1>
      <div className="mb-6 print:hidden">
        <BackLink to={adminProjectHref(id)} label="Nazad na projekat" />
      </div>
      {poster && !isPublic ? (
        <Alert variant="warning" role="status" className="mb-5 print:hidden">
          <AlertDescription>
            Projekat je sakriven, pa kod trenutno vodi na stranicu koja nije dostupna.
          </AlertDescription>
        </Alert>
      ) : null}
      {poster ? (
        <ProjectQrPoster {...poster} />
      ) : (
        <EmptyState
          icon={QrCode}
          heading="QR kod čeka prvu objavu"
          description="Do tada se adresa projekta još može promijeniti, pa bi odštampan kod mogao prestati raditi."
        />
      )}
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
