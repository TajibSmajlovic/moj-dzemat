import { createContext } from "react-router";

import type { staffMember } from "#app/features/auth/staff.server";

export type CurrentUser = NonNullable<ReturnType<typeof staffMember>>;

/**
   Authenticated staff member for the current React Router request.

   There is deliberately no default value: protected loaders and actions
   fail closed when they are invoked outside the admin middleware chain.
 */
// eslint-disable-next-line @eslint-react/naming-convention-context-name -- React Router context, not a React context
export const adminUserContext = createContext<CurrentUser>();
