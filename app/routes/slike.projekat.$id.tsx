import { getCurrentUser } from "#app/features/auth/auth.server";
import { invariantResponse } from "#app/lib/invariant";
import { prisma } from "#app/server/db.server";
import { imageResponse } from "#app/server/image-response.server";

import type { Route } from "./+types/slike.projekat.$id";

/** Streams a photo of a project. Photos of a draft or hidden project are only for editors. */
export async function loader({ params, request }: Route.LoaderArgs) {
  const image = await prisma.projectImage.findUnique({
    where: { id: params.id },
    select: { data: true, contentType: true, project: { select: { visibility: true } } },
  });

  invariantResponse(image, "Slika nije pronađena.", { status: 404 });

  const isPublic = image.project.visibility === "published";
  const currentUser = isPublic ? null : await getCurrentUser(request);

  invariantResponse(
    isPublic || currentUser?.permissions.includes("projects"),
    "Slika nije pronađena.",
    { status: 404 },
  );

  return imageResponse(image, { isPublic });
}

// Do not add `ErrorBoundary` here, for the reason given in `slike.$id.tsx`.
