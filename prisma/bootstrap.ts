import { z } from "zod";

import { ADMIN_ROLE } from "../app/features/auth/access";
import { prisma } from "../app/server/db.server";

/** Creating the protected role marks the same transaction that assigns the first administrators. */
export async function bootstrapAdmins(configured = "") {
  return prisma.$transaction(async (tx) => {
    if (await tx.role.findUnique({ where: { id: ADMIN_ROLE.id } })) return;
    const emails = [
      ...new Set(
        configured
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
      ),
    ];
    const existing = await tx.user.count();

    if (!existing && !emails.length) return;

    if (!emails.length || emails.some((email) => !z.email().safeParse(email).success)) {
      throw new Error("Check ADMIN_SEED_EMAILS before initializing staff access.");
    }

    const listed = await tx.user.count({ where: { email: { in: emails } } });

    if (!listed && existing) {
      throw new Error(
        "No configured administrator matches an existing account. Review ADMIN_SEED_EMAILS before continuing.",
      );
    }

    const users = [];

    for (const email of emails) {
      users.push(
        await tx.user.upsert({
          where: { email },
          create: { email, disabled: false },
          update: { disabled: false },
          select: { id: true },
        }),
      );
    }

    await tx.role.create({ data: { ...ADMIN_ROLE, users: { connect: users } } });

    return { admins: users.length, disabled: existing - listed };
  });
}
