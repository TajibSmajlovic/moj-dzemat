import { adminUserContext } from "#app/features/auth/auth-context";
import { checkIn } from "#app/features/auth/presence.server";

import type { Route } from "./+types/admin.prisutni";

export function action({ context }: Route.ActionArgs) {
  return Response.json(checkIn(context.get(adminUserContext)), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
