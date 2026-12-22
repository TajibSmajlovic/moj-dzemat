import { adminUserContext } from "#app/features/auth/auth-context";
import { ProjectQrPoster } from "#app/features/projects/admin/components/project-qr-poster";
import { getAdminProjectHeader } from "#app/features/projects/admin/project-admin.server";
import { qrCodeSvg } from "#app/features/projects/admin/project-qr.server";
import { projectHref } from "#app/features/projects/project-routes";
import { invariantResponse } from "#app/lib/invariant";
import { absoluteUrl } from "#app/lib/url";
import { env } from "#app/server/env.server";

import type { Route } from "./+types/admin.projekti.$id.qr";

export async function loader({ context, params }: Route.LoaderArgs) {
  context.get(adminUserContext);

  const project = await getAdminProjectHeader(params.id);

  invariantResponse(project, "Projekat nije pronađen.", { status: 404 });

  // The address of a draft can still change, so a code for it could end up on paper and dead.
  if (project.visibility === "draft") return { poster: null, isPublic: false };

  const url = absoluteUrl(env().APP_URL, projectHref(project.slug));

  return {
    poster: { name: project.name, slug: project.slug, url, svg: qrCodeSvg(url) },
    isPublic: project.visibility === "published",
  };
}

export default function AdminProjectQr({ loaderData }: Route.ComponentProps) {
  const { poster, isPublic } = loaderData;

  if (!poster) {
    return (
      <p className="border-border bg-card rounded-2xl border p-8 text-center text-sm">
        QR kod će biti dostupan kad prvi put objavite projekat. Do tada se adresa još može
        promijeniti.
      </p>
    );
  }

  return (
    <>
      {isPublic ? null : (
        <p
          role="status"
          className="border-secondary/50 bg-secondary/10 mb-5 rounded-xl border p-4 text-sm print:hidden"
        >
          Projekat je sakriven, pa kod trenutno vodi na stranicu koja nije dostupna.
        </p>
      )}
      <ProjectQrPoster {...poster} />
    </>
  );
}
