import { errors, SignJWT, jwtVerify, type JWTPayload } from "jose";

import type { CurrentUser } from "#app/features/auth/auth-context";
import { PASSWORD_RESET_TOKEN_TTL_SECONDS } from "#app/features/auth/auth-policy";
import { staffSelect, staffMember } from "#app/features/auth/staff.server";
import { prisma } from "#app/server/db.server";
import { env } from "#app/server/env.server";

/**
   Invitations and password resets share a signed link. Changing either the
   password or effective access invalidates outstanding links.

   Structure:
     payload: { sub: userId, pwdv: passwordVersion, accessVersion, iat, exp }
     sig:     HS256 with the current PASSWORD_RESET_SECRET (first csv entry)
     verify:  accept any csv entry so rotation is zero-downtime
 */

const ALG = "HS256";

function encodeSecret(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

function secrets(): { signer: string; verifiers: string[] } {
  const list = env().PASSWORD_RESET_SECRET;
  // list is guaranteed non-empty by the env schema.
  const [first, ...rest] = list;

  return { signer: first!, verifiers: [first!, ...rest] };
}

type ResetPayload = JWTPayload & { pwdv: string; accessVersion: number };

function passwordVersion(updatedAt: Date | null): string {
  return updatedAt?.toISOString() ?? "init";
}

export async function signResetToken({
  userId,
  accessVersion,
  passwordUpdatedAt,
}: {
  userId: string;
  accessVersion: number;
  passwordUpdatedAt: Date | null;
}): Promise<string> {
  const { signer } = secrets();

  return new SignJWT({ accessVersion, pwdv: passwordVersion(passwordUpdatedAt) })
    .setProtectedHeader({ alg: ALG })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${PASSWORD_RESET_TOKEN_TTL_SECONDS}s`)
    .sign(encodeSecret(signer));
}

type VerifyResult =
  | { ok: true; user: CurrentUser; passwordUpdatedAt: Date | null }
  | { ok: false; reason: "invalid" | "expired" | "superseded" | "unknown-user" };

export async function verifyResetToken(token: string): Promise<VerifyResult> {
  const { verifiers } = secrets();

  let payload: ResetPayload | undefined;
  let expired = false;

  for (const secret of verifiers) {
    try {
      const result = await jwtVerify<ResetPayload>(token, encodeSecret(secret), {
        algorithms: [ALG],
      });

      payload = result.payload;
      break;
    } catch (error) {
      if (error instanceof errors.JWTExpired) expired = true;
      // Try the next verifier (rotation case).
    }
  }

  if (!payload) return { ok: false, reason: expired ? "expired" : "invalid" };

  const userId = payload.sub;

  if (typeof userId !== "string") return { ok: false, reason: "invalid" };

  const record = await prisma.user.findUnique({
    where: { id: userId },
    select: { ...staffSelect, password: { select: { updatedAt: true } } },
  });

  const user = record && staffMember(record);

  if (!record || !user) return { ok: false, reason: "unknown-user" };

  const passwordUpdatedAt = record.password?.updatedAt ?? null;

  if (
    payload.accessVersion !== user.accessVersion ||
    payload.pwdv !== passwordVersion(passwordUpdatedAt)
  ) {
    return { ok: false, reason: "superseded" };
  }

  return { ok: true, user, passwordUpdatedAt };
}
