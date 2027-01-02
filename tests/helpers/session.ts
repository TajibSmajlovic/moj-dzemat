import { commitSession, getSession } from "#app/features/auth/session.server";
import { prisma } from "#app/server/db.server";

/**
   Build a `Cookie:` header value tied to `userId` so authentication
   resolves the test user through the real session storage. Returns just
   the `name=value` portion (no attributes) suitable for re-use in
   `Cookie:` headers.
 */
export async function sessionCookieFor(userId: string): Promise<string> {
  const session = await getSession(null);

  const { accessVersion } = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { accessVersion: true },
  });

  session.set("userId", userId);
  session.set("accessVersion", accessVersion);
  const cookieHeader = await commitSession(session);

  return cookieHeader.split(";", 1)[0]!;
}
