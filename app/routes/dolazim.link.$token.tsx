import { href, redirect } from "react-router";

import { PageMain } from "#app/components/layout/page-main";
import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { signupHref } from "#app/features/posts/post-routes";
import { rememberToken } from "#app/features/posts/signups/signup-cookie.server";
import { findSignupPostId } from "#app/features/posts/signups/signups.server";
import { requireId } from "#app/lib/id";
import { invariantResponse } from "#app/lib/invariant";
import { buildNoindexMeta } from "#app/lib/seo";

import type { Route } from "./+types/dolazim.link.$token";

export function meta() {
  return buildNoindexMeta("Prijava nije pronađena");
}

/**
   Hands a sign-up to this browser. It changes nothing, because messengers open
   links to preview them. The redirect takes the secret out of the address, so
   neither the browser's history nor the page statistics keep it. An error page
   keeps the address, so this route stays out of the layout that loads them.
 */
export async function loader({ request, params }: Route.LoaderArgs) {
  const token = requireId(params.token);
  const postId = await findSignupPostId(token);

  invariantResponse(postId, "Prijava nije pronađena.", { status: 404 });

  return redirect(signupHref(postId), {
    headers: {
      "Cache-Control": "no-store",
      "Set-Cookie": await rememberToken(request, token),
    },
  });
}

export default function SignupLink() {
  return null;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return (
    <PageMain className="max-w-3xl">
      <SegmentErrorBoundary
        error={error}
        notFoundMessage="Ova prijava više ne postoji. Možda je otkazana, ili je događaj prošao pa smo je obrisali."
        backTo={href("/")}
        backLabel="Povratak na početnu"
      />
    </PageMain>
  );
}
