import { getCurrentUser } from "#app/features/auth/auth.server";
import { invariantResponse } from "#app/lib/invariant";
import { prisma } from "#app/server/db.server";
import { imageResponse } from "#app/server/image-response.server";

import type { Route } from "./+types/slike.$id";

/** Streams a single post image blob. Photos of a draft are only for editors. */
export async function loader({ params, request }: Route.LoaderArgs) {
  const image = await prisma.postImage.findUnique({
    where: { id: params.id },
    select: {
      data: true,
      contentType: true,
      post: { select: { status: true } },
    },
  });

  invariantResponse(image, "Slika nije pronađena.", { status: 404 });

  const isPublic = image.post.status === "published";
  const currentUser = isPublic ? null : await getCurrentUser(request);

  invariantResponse(
    isPublic || currentUser?.permissions.includes("content"),
    "Slika nije pronađena.",
    { status: 404 },
  );

  return imageResponse(image, { isPublic });
}

// Do not add `ErrorBoundary` here: @react-router/dev only treats a route as a
// resource route (raw `loader` Response, no HTML shell) when there is no
// default export *and* no ErrorBoundary. An ErrorBoundary would make `/slike/*`
// return `text/html` and break `<img src="/slike/...">`.
