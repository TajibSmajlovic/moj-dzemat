import { bootstrapAdmins } from "#prisma/bootstrap";
import { describe, expect, it, vi } from "vitest";

import { ADMIN_ID } from "#app/features/auth/access";
import { adminUserContext } from "#app/features/auth/auth-context";
import { canOpen, landingPage } from "#app/features/auth/auth-routes";
import { getCurrentUser, login } from "#app/features/auth/auth.server";
import { listUsers, manageRole, manageUser } from "#app/features/auth/management.server";
import { resetPassword } from "#app/features/auth/reset-password.server";
import { signResetToken, verifyResetToken } from "#app/features/auth/reset-token.server";
import { prisma } from "#app/server/db.server";
import * as email from "#app/server/email.server";

import { createUser } from "../../factories";
import { createAdminSession } from "../../helpers/auth";
import { testUrl } from "../../helpers/route";

function form(intent: string, fields: Record<string, string | string[]>) {
  const body = new FormData();

  body.set("intent", intent);

  for (const [name, values] of Object.entries(fields)) {
    for (const value of [values].flat()) body.append(name, value);
  }

  return body;
}

async function admin() {
  const { context, password } = await createAdminSession();
  const actor = context.get(adminUserContext);

  return {
    actor,
    password: password!,
    user: (intent: string, fields: Record<string, string | string[]>) =>
      manageUser(actor, form(intent, fields)),
    role: (intent: string, fields: Record<string, string | string[]>) =>
      manageRole(actor, form(intent, fields)),
  };
}

function session(cookie: string) {
  return getCurrentUser(new Request(testUrl("/admin"), { headers: { Cookie: cookie } }));
}

const invalid = { init: { status: 400 } };

describe("staff access", () => {
  it("matches the configured users once, leaving unlisted history disabled even after another seed", async () => {
    await prisma.role.deleteMany({ where: { id: ADMIN_ID } });
    const original = await prisma.user.create({ data: { email: "first@example.test" } });
    const other = await prisma.user.create({ data: { email: "other@example.test" } });

    await expect(bootstrapAdmins("unknown@example.test")).rejects.toThrow("No configured");
    expect(
      await bootstrapAdmins(" First@example.test,first@example.test,new@example.test"),
    ).toEqual({ admins: 2, disabled: 1 });
    const { users } = await listUsers();

    expect(users).toContainEqual(
      expect.objectContaining({ id: other.id, administrator: false, disabled: true }),
    );
    expect(users).toContainEqual(
      expect.objectContaining({ id: original.id, administrator: true, disabled: false }),
    );
    await prisma.user.update({
      where: { id: original.id },
      data: { disabled: true, roles: { set: [] } },
    });
    await bootstrapAdmins("first@example.test,other@example.test");
    expect(await prisma.user.count({ where: { disabled: true } })).toBe(2);
  });
  it("allows all four areas together without giving control over people or contacts", async () => {
    const { context } = await createAdminSession({ roleIds: ["editor", "manager", "imam"] });
    const actor = context.get(adminUserContext);

    for (const path of [
      "objave/:id/pregled",
      "dogadjaji/:id/qr",
      "projekti/:id/prikupljanje",
      "pitanja",
      "namazi",
    ]) {
      expect(canOpen(actor, "/admin/" + path)).toBe(true);
    }

    for (const path of ["kontakt", "uloge", "korisnici", "unknown"]) {
      expect(canOpen(actor, "/admin/" + path)).toBe(false);
    }

    await expect(manageRole(actor, form("delete", { id: "editor" }))).rejects.toMatchObject({
      status: 403,
    });
    const account = await createAdminSession({ roleIds: ["manager"] });
    const manager = account.context.get(adminUserContext);

    expect(landingPage(manager, "/admin/projekti/abc/faze")).toBe("/admin/projekti/abc/faze");
    expect(landingPage(manager, "/admin/objave")).toBe("/admin/projekti");
    expect(landingPage(manager, "//example.test/admin/projekti")).toBe("/admin/projekti");
  });
  it("keeps a failed invitation retryable without overwriting an existing user", async () => {
    const { user, password } = await admin();
    const address = "invite@example.test";
    const send = vi.spyOn(email, "sendEmail").mockRejectedValueOnce(new Error("unavailable"));

    try {
      expect(await user("invite", { email: address, roles: ADMIN_ID })).toMatchObject(invalid);
      expect(await user("invite", { email: address, roles: "missing" })).toMatchObject(invalid);
      expect(
        await user("invite", { email: address.toUpperCase(), roles: ["editor", "manager"] }),
      ).toBeInstanceOf(Response);
      const target = await prisma.user.findUniqueOrThrow({
        where: { email: address },
        include: { roles: true, password: true },
      });

      expect(target.password).toBeNull();
      expect(target.roles).toHaveLength(2);
      const id = target.id;

      expect(await user("invite", { email: address, roles: "imam" })).toMatchObject(invalid);
      expect(await user("promote", { id, password })).toMatchObject(invalid);
      expect(await user("assign", { id, roles: ADMIN_ID })).toMatchObject(invalid);
      expect(await user("resend", { id })).toBeInstanceOf(Response);
      expect(send).toHaveBeenCalledTimes(2);
      const mail = email.getLastCapturedEmail();

      expect(mail?.subject).toContain("Poziv");
      const token = mail?.text.match(/nova-lozinka\/([^\s]+)/)?.[1] ?? "";

      expect(await verifyResetToken(token)).toMatchObject({
        ok: true,
        user: { id, permissions: ["content", "projects"] },
      });
      expect(await user("disable", { id })).toBeInstanceOf(Response);
      expect(await user("resend", { id })).toMatchObject(invalid);
      expect(await user("invite", { email: address, roles: "imam" })).toMatchObject(invalid);
      expect(await user("restore", { id, roles: "manager" })).toBeInstanceOf(Response);
      expect(await verifyResetToken(token)).toMatchObject({ ok: false });
      expect(
        await resetPassword({
          userId: id,
          accessVersion: 0,
          hash: "unused",
          passwordUpdatedAt: null,
        }),
      ).toBe(false);
    } finally {
      send.mockRestore();
    }
  });
  it("only revokes sessions whose effective permissions changed, including other role grants", async () => {
    const { role, user } = await admin();
    const name = "Uredništvo";

    expect(await role("save", { name, permissions: "content" })).toBeInstanceOf(Response);
    const { id } = await prisma.role.findUniqueOrThrow({ where: { name } });
    const a = await createAdminSession({ roleIds: [id] });
    const b = await createAdminSession({ roleIds: [id, "manager"] });

    expect(await role("delete", { id })).toMatchObject(invalid);
    expect(await role("save", { id, name: "Redakcija", permissions: "content" })).toBeInstanceOf(
      Response,
    );
    expect(await session(a.cookie)).toBeTruthy();
    expect(await role("save", { id, name, permissions: ["content", "projects"] })).toBeInstanceOf(
      Response,
    );
    expect(await session(a.cookie)).toBeNull();
    expect(await session(b.cookie)).toBeTruthy();
    await user("assign", { id: b.user.id, roles: [id] });
    expect(await session(b.cookie)).toBeTruthy();
    await user("assign", { id: b.user.id, roles: "imam" });
    expect(await session(b.cookie)).toBeNull();
    await user("disable", { id: a.user.id });
    expect(await role("delete", { id })).toBeInstanceOf(Response);
  });
  it("protects the administrator role and rejects empty or unknown grants", async () => {
    const { role } = await admin();

    expect(await role("save", { id: ADMIN_ID, name: "X", permissions: "projects" })).toMatchObject(
      invalid,
    );
    expect(await role("delete", { id: ADMIN_ID })).toMatchObject(invalid);

    for (const permissions of [[], ["administrator"], ["invalid"]]) {
      expect(await role("save", { name: "Example", permissions })).toMatchObject(invalid);
    }

    expect(await role("save", { name: "administrator", permissions: "projects" })).toMatchObject(
      invalid,
    );
  });
  it("requires the acting password to promote and revokes the old session and links", async () => {
    const { user, password } = await admin();
    const {
      user: { id },
      cookie,
    } = await createAdminSession({ roleIds: ["editor"] });
    const credential = await prisma.password.findUniqueOrThrow({ where: { userId: id } });
    const token = await signResetToken({
      userId: id,
      passwordUpdatedAt: credential.updatedAt,
      accessVersion: 0,
    });

    expect(await user("promote", { id, password: "wrong" })).toMatchObject(invalid);
    expect(await user("resend", { id })).toMatchObject(invalid);
    expect(await user("promote", { id, password })).toBeInstanceOf(Response);
    expect(await verifyResetToken(token)).toMatchObject({ ok: false });
    expect(await session(cookie)).toBeNull();
    expect(await user("demote", { id, roles: "editor" })).toBeInstanceOf(Response);
  });
  it("refuses a disabled login even with the correct password", async () => {
    const { user } = await admin();
    const account = await createUser({ roleIds: ["editor"] });

    await user("disable", { id: account.user.id });
    expect(
      await login({
        request: new Request(testUrl("/prijava")),
        email: account.user.email,
        password: account.password!,
      }),
    ).toEqual({ ok: false, reason: "invalid-credentials" });
  });
  it("preserves a working administrator during concurrent changes and ignores pending ones", async () => {
    const first = await admin();

    await createUser({ password: null });
    expect(await first.user("disable", { id: first.actor.id })).toMatchObject(invalid);
    expect(await first.user("demote", { id: first.actor.id, roles: "editor" })).toMatchObject(
      invalid,
    );
    const second = await admin();
    const results = await Promise.all([
      first.user("disable", { id: first.actor.id }),
      second.user("demote", { id: second.actor.id, roles: "editor" }),
    ]);

    expect(results.filter((result) => result instanceof Response)).toHaveLength(1);
    const { users } = await listUsers();

    expect(users.filter((u) => u.activated && !u.disabled && u.administrator)).toHaveLength(1);
  });
});
