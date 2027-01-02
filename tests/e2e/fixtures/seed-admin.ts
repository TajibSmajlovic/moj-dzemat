export { ADMIN_EMAIL, ADMIN_PASSWORD } from "./admin-credentials";
import bcrypt from "bcryptjs";

import { ADMIN_ROLE } from "../../../app/features/auth/access";
import { prisma } from "../../../app/server/db.server";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./admin-credentials";

/**
   Restores the admin every spec signs in with: the user exists and its
   password is the seeded one.

   Restore-safe, so a spec that changes the admin password (see the
   forgot-password flow in `auth.spec.ts`) can put it back from a
   `finally` block without re-driving the UI. Nothing caches users, so a
   direct write is visible to the running server immediately.

   Run before any fixture that references the admin: `ensurePosts` looks
   it up by email to set `authorId`.
 */
export async function ensureAdmin() {
  const roles = { connectOrCreate: { where: { id: ADMIN_ROLE.id }, create: ADMIN_ROLE } };
  const user = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    create: { email: ADMIN_EMAIL, name: "Admin", disabled: false, roles },
    update: { disabled: false, roles },
    select: { id: true },
  });

  // Cost 4 matches `tests/factories.ts`: still the real bcrypt path, but
  // cheap enough to run after every test that touches authentication.
  const hash = await bcrypt.hash(ADMIN_PASSWORD, 4);

  await prisma.password.upsert({
    where: { userId: user.id },
    create: { userId: user.id, hash },
    update: { hash },
  });
}
