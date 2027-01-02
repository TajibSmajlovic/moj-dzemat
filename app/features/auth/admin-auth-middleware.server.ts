import type { MiddlewareFunction } from "react-router";

import { adminUserContext } from "#app/features/auth/auth-context";
import { canOpen } from "#app/features/auth/auth-routes";
import { requireStaff } from "#app/features/auth/auth.server";

/**
   Authenticates the complete `/admin` route branch once and makes the
   resulting user available to every matched admin loader/action.
 */
export const adminAuthMiddleware: MiddlewareFunction<Response> = async (
  { request, url, pattern, context },
  next,
) => {
  const user = await requireStaff(request, url);

  // File routes are relative to the root layout, which has no path.
  const path = pattern.startsWith("/") ? pattern : "/" + pattern;

  if (!canOpen(user, path)) throw new Response("Pristup odbijen.", { status: 403 });

  context.set(adminUserContext, user);

  return next();
};
