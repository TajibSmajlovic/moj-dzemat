import { isPrismaKnownRequestError, prisma } from "#app/server/db.server";

/** A losing reset must not overwrite the winner's password or revoke its session. */
export async function resetPassword({
  userId,
  accessVersion,
  passwordUpdatedAt,
  hash,
}: {
  userId: string;
  accessVersion: number;
  passwordUpdatedAt: Date | null;
  hash: string;
}): Promise<boolean> {
  try {
    return await prisma.$transaction(async (tx) => {
      const enabled = await tx.user.findUnique({
        where: { id: userId, accessVersion, disabled: false },
        select: { id: true },
      });

      if (!enabled) return false;

      if (passwordUpdatedAt === null) {
        await tx.password.create({ data: { userId, hash } });
      } else {
        const changed = await tx.password.updateMany({
          where: { userId, updatedAt: passwordUpdatedAt },
          data: {
            hash,
            // Even two writes in one clock tick must have different reset versions.
            updatedAt: new Date(Math.max(Date.now(), passwordUpdatedAt.getTime() + 1)),
          },
        });

        if (changed.count === 0) return false;
      }

      await tx.session.deleteMany({ where: { userId } });

      return true;
    });
  } catch (error) {
    if (passwordUpdatedAt === null && isPrismaKnownRequestError(error, "P2002")) return false;

    throw error;
  }
}
