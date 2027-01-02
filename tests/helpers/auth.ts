import { RouterContextProvider } from "react-router";

import { adminUserContext, type CurrentUser } from "#app/features/auth/auth-context";
import { staffMember } from "#app/features/auth/staff.server";

import { createUser } from "../factories";
import { sessionCookieFor } from "./session";

type CreateAdminSessionOptions = Parameters<typeof createUser>[0];
export type AdminRouteContext = RouterContextProvider;

function createAdminContext(user: CurrentUser) {
  const context = new RouterContextProvider();

  context.set(adminUserContext, user);

  return context;
}

export async function createAdminSession(options: CreateAdminSessionOptions = {}) {
  const { user, password } = await createUser(options);
  const cookie = await sessionCookieFor(user.id);
  const member = staffMember(user);

  if (!member) throw new Error("Test user needs a role");
  const context = createAdminContext(member);

  return { user, password, cookie, context };
}
