import { afterEach, describe, expect, it, vi } from "vitest";

import { PASSWORD_RESET_TOKEN_TTL_SECONDS } from "#app/features/auth/auth-policy";
import { hashPassword } from "#app/features/auth/auth.server";
import { signResetToken, verifyResetToken } from "#app/features/auth/reset-token.server";
import { SECOND_MS } from "#app/lib/time";
import { prisma } from "#app/server/db.server";
import type * as EnvModule from "#app/server/env.server";

import { createUser } from "../../factories";

const environment = vi.hoisted(() => ({ overrides: {} }));

vi.mock("#app/server/env.server", async (importOriginal) => {
  const actual = await importOriginal<typeof EnvModule>();

  return { ...actual, env: () => ({ ...actual.env(), ...environment.overrides }) };
});

afterEach(() => {
  environment.overrides = {};
});

describe("reset-token.server", () => {
  it("verifies a fresh token", async () => {
    const { user } = await createUser();
    const row = await prisma.password.findUnique({
      where: { userId: user.id },
    });
    const token = await signResetToken({
      accessVersion: 0,
      userId: user.id,
      passwordUpdatedAt: row?.updatedAt ?? null,
    });

    const result = await verifyResetToken(token);

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.user.id).toBe(user.id);
  });

  it("verifies a fresh token for an existing user that has not set a password yet", async () => {
    const { user } = await createUser({ password: null });
    const token = await signResetToken({
      accessVersion: 0,
      userId: user.id,
      passwordUpdatedAt: null,
    });

    const result = await verifyResetToken(token);

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.user.id).toBe(user.id);
  });

  it("rejects when the password hash has changed (supersession)", async () => {
    const { user } = await createUser();
    const row = await prisma.password.findUnique({
      where: { userId: user.id },
    });
    const token = await signResetToken({
      accessVersion: 0,
      userId: user.id,
      passwordUpdatedAt: row?.updatedAt ?? null,
    });

    await prisma.password.update({
      where: { userId: user.id },
      data: {
        hash: await hashPassword("brand-new-password"),
        updatedAt: new Date((row?.updatedAt.getTime() ?? Date.now()) + 1000),
      },
    });

    const result = await verifyResetToken(token);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("superseded");
  });

  it("rejects a gibberish token", async () => {
    const result = await verifyResetToken("not.a.jwt");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("invalid");
  });

  it("rejects an expired token", async () => {
    const { user } = await createUser();
    const row = await prisma.password.findUnique({
      where: { userId: user.id },
    });

    vi.useFakeTimers();

    try {
      const issuedAt = new Date("2026-01-01T00:00:00.000Z");

      vi.setSystemTime(issuedAt);
      const token = await signResetToken({
        accessVersion: 0,
        userId: user.id,
        passwordUpdatedAt: row?.updatedAt ?? null,
      });

      vi.setSystemTime(
        new Date(issuedAt.getTime() + PASSWORD_RESET_TOKEN_TTL_SECONDS * SECOND_MS + SECOND_MS),
      );
      const result = await verifyResetToken(token);

      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toBe("expired");
    } finally {
      vi.useRealTimers();
    }
  });

  it("accepts a link signed before the secret was rotated until the old secret is removed", async () => {
    const { user } = await createUser({ password: null });

    environment.overrides = { PASSWORD_RESET_SECRET: ["old-secret-1234567"] };
    const token = await signResetToken({
      accessVersion: 0,
      userId: user.id,
      passwordUpdatedAt: null,
    });

    environment.overrides = { PASSWORD_RESET_SECRET: ["new-secret-1234567", "old-secret-1234567"] };
    expect(await verifyResetToken(token)).toMatchObject({ ok: true, user: { id: user.id } });

    environment.overrides = { PASSWORD_RESET_SECRET: ["new-secret-1234567"] };
    expect(await verifyResetToken(token)).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects a token for a deleted user", async () => {
    const { user } = await createUser();
    const token = await signResetToken({
      accessVersion: 0,
      userId: user.id,
      passwordUpdatedAt: null,
    });

    await prisma.user.delete({ where: { id: user.id } });

    const result = await verifyResetToken(token);

    expect(result.ok).toBe(false);
  });
});
