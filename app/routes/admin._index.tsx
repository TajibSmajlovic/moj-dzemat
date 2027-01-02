import { redirect } from "react-router";

import { adminUserContext } from "#app/features/auth/auth-context";
import { landingPage } from "#app/features/auth/auth-routes";

import type { Route } from "./+types/admin._index";

export function loader({ context }: Route.LoaderArgs) {
  return redirect(landingPage(context.get(adminUserContext)));
}
