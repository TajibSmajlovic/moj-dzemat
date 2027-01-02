import type { Prisma } from "#generated/prisma/client";

import { accessFor } from "#app/features/auth/access";

export const staffSelect = {
  id: true,
  name: true,
  email: true,
  accessVersion: true,
  disabled: true,
  roles: { select: { id: true, permissions: { select: { permission: true } } } },
} as const;

type StaffRecord = Prisma.UserGetPayload<{ select: typeof staffSelect }>;

export function staffMember(user: StaffRecord) {
  if (user.disabled) return null;
  const access = accessFor(user.roles);

  if (!access.permissions.length) return null;
  const { id, name, email, accessVersion } = user;

  return { id, name, email, accessVersion, ...access };
}
