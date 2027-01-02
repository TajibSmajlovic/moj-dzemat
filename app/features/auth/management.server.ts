import { data, href } from "react-router";

import type { Prisma } from "#generated/prisma/client";
import { z } from "zod";

import { ADMIN_ID, accessFor, permissionSchema } from "#app/features/auth/access";
import type { CurrentUser } from "#app/features/auth/auth-context";
import { MAX_PASSWORD_BYTES } from "#app/features/auth/auth-policy";
import { verifyPassword } from "#app/features/auth/auth.server";
import { sendPasswordLink } from "#app/features/auth/password-link.server";
import { staffSelect } from "#app/features/auth/staff.server";
import { emailField, passwordField } from "#app/lib/form-schema";
import { invariantResponse } from "#app/lib/invariant";
import { createActionToast } from "#app/lib/toast";
import { isPrismaKnownRequestError, prisma } from "#app/server/db.server";
import { logger } from "#app/server/logger.server";
import { invitationLimiter, promotionLimiter } from "#app/server/rate-limit.server";
import { redirectWithToast } from "#app/server/toast.server";

type Tx = Prisma.TransactionClient;

const roleSelect = { id: true, name: true, permissions: { select: { permission: true } } } as const;
const recipientSelect = {
  id: true,
  email: true,
  accessVersion: true,
  password: { select: { updatedAt: true } },
} as const;

export async function listUsers() {
  const [users, roles] = await Promise.all([
    prisma.user.findMany({
      orderBy: { email: "asc" },
      select: {
        id: true,
        email: true,
        name: true,
        disabled: true,
        password: { select: { userId: true } },
        roles: { orderBy: { name: "asc" }, select: { id: true, name: true } },
      },
    }),
    prisma.role.findMany({
      where: { id: { not: ADMIN_ID } },
      orderBy: { name: "asc" },
      select: roleSelect,
    }),
  ]);

  return {
    users: users.map(({ password, ...user }) => ({
      ...user,
      activated: !!password,
      administrator: user.roles.some((r) => r.id === ADMIN_ID),
    })),
    roles: roles.map(({ id, name, permissions }) => ({
      id,
      name,
      permissions: accessFor([{ id, permissions }]).permissions,
    })),
  };
}

export async function listRoles() {
  const roles = await prisma.role.findMany({
    orderBy: { name: "asc" },
    select: {
      ...roleSelect,
      users: { select: { id: true, email: true }, orderBy: { email: "asc" } },
    },
  });

  return roles.map((role) => ({ ...role, ...accessFor([role]) }));
}

class Refusal extends Error {}

function refuse(message: string): never {
  throw new Refusal(message);
}

function invalid(error: string) {
  return data({ error }, { status: 400 });
}

async function checkAdministrator(tx: Tx, actor: CurrentUser, hash?: string) {
  const authorized = await tx.user.findUnique({
    where: {
      id: actor.id,
      accessVersion: actor.accessVersion,
      disabled: false,
      roles: { some: { id: ADMIN_ID } },
      ...(hash && { password: { is: { hash } } }),
    },
    select: { id: true },
  });

  invariantResponse(authorized, "Pristup odbijen.", { status: 403 });
}

type Roles = Parameters<typeof accessFor>[0];

function accessChanged(before: Roles, after: Roles) {
  const oldAccess = accessFor(before);
  const newAccess = accessFor(after);

  // Both lists follow the permission catalog, regardless of role order or overlap.
  return (
    oldAccess.administrator !== newAccess.administrator ||
    oldAccess.permissions.join(",") !== newAccess.permissions.join(",")
  );
}

async function revoke(tx: Tx, ids: string[]) {
  if (!ids.length) return;
  await tx.user.updateMany({
    where: { id: { in: ids } },
    data: { accessVersion: { increment: 1 } },
  });
  await tx.session.deleteMany({ where: { userId: { in: ids } } });
}

const id = z.string().min(1).max(128);
const assignment = z
  .array(id)
  .min(1, "Odaberite barem jednu ulogu.")
  .transform((ids) => [...new Set(ids)]);
const userCommand = z.discriminatedUnion("intent", [
  z.object({
    intent: z.literal("invite"),
    email: emailField().max(254).toLowerCase(),
    roles: assignment,
  }),
  z.object({ intent: z.literal("resend"), id }),
  z.object({
    intent: z.literal("promote"),
    id,
    password: passwordField({ maxBytes: MAX_PASSWORD_BYTES }),
  }),
  z.object({ intent: z.literal("disable"), id }),
  z.object({ intent: z.enum(["assign", "restore", "demote"]), id, roles: assignment }),
]);

async function ordinaryRoles(tx: Tx, ids: string[]) {
  const roles = await tx.role.findMany({
    where: { id: { in: ids, not: ADMIN_ID } },
    select: { id: true },
  });

  if (roles.length !== ids.length) {
    refuse("Odaberite postojeće uloge bez administratorskog pristupa.");
  }

  return roles;
}

async function confirmPromotion(actor: CurrentUser, password: string) {
  if (!actor.administrator || !promotionLimiter.check(actor.id).ok) {
    refuse("Previše pokušaja. Pokušajte kasnije.");
  }

  const credential = await prisma.password.findUnique({ where: { userId: actor.id } });

  if (!credential || !(await verifyPassword(password, credential.hash))) {
    refuse("Vaša lozinka nije ispravna.");
  }

  promotionLimiter.reset(actor.id);

  return credential.hash;
}

async function changeUser(tx: Tx, command: z.infer<typeof userCommand>) {
  if (command.intent === "invite") {
    if (await tx.user.findUnique({ where: { email: command.email }, select: { id: true } })) {
      refuse("Korisnik s tom e-mail adresom već postoji.");
    }

    const recipient = await tx.user.create({
      data: {
        email: command.email,
        disabled: false,
        roles: { connect: await ordinaryRoles(tx, command.roles) },
      },
      select: recipientSelect,
    });

    return { id: recipient.id, recipient };
  }

  const target = await tx.user.findUnique({
    where: { id: command.id },
    select: { ...staffSelect, ...recipientSelect },
  });

  if (!target) refuse("Korisnik nije pronađen.");
  const { administrator } = accessFor(target.roles);

  if (command.intent === "resend") {
    if (target.disabled || target.password) {
      refuse("Poziv možete ponoviti samo dok korisnik čeka prvu prijavu.");
    }

    return { id: target.id, recipient: target };
  }

  const restoring = command.intent === "restore";
  const demoting = command.intent === "demote";

  if (target.disabled !== restoring) {
    refuse("Status korisnika je promijenjen. Osvježite stranicu.");
  }

  if (command.intent === "promote" && (administrator || !target.password)) {
    refuse("Prvo je potrebno prihvatiti poziv.");
  }

  if (administrator !== demoting && command.intent !== "disable") {
    refuse("Provjerite administratorski pristup.");
  }

  const disabled = command.intent === "disable";
  const roles =
    command.intent === "promote"
      ? [{ id: ADMIN_ID }]
      : command.intent === "disable"
        ? []
        : await ordinaryRoles(tx, command.roles);
  const updated = await tx.user.update({
    where: { id: target.id },
    data: { disabled, roles: { set: roles } },
    select: staffSelect,
  });

  if (
    administrator &&
    !(await tx.user.count({
      where: { disabled: false, password: { isNot: null }, roles: { some: { id: ADMIN_ID } } },
    }))
  ) {
    refuse("Mora ostati barem jedan aktivan administrator.");
  }

  if (disabled || target.disabled || accessChanged(target.roles, updated.roles)) {
    await revoke(tx, [target.id]);
  }

  return { id: target.id, recipient: null };
}

const messages = {
  promote: "Korisnik je sada administrator.",
  disable: "Pristup je onemogućen.",
  restore: "Pristup je ponovo omogućen.",
  assign: "Uloge su sačuvane.",
  demote: "Administratorski pristup je uklonjen.",
  invite: "Poziv je poslan.",
  resend: "Poziv je ponovo poslan.",
};

export async function manageUser(actor: CurrentUser, form: FormData) {
  const parsed = userCommand.safeParse({
    intent: form.get("intent"),
    email: form.get("email"),
    roles: form.getAll("roles"),
    id: form.get("id"),
    password: form.get("password"),
  });

  if (!parsed.success) return invalid(parsed.error.issues[0]?.message ?? "Provjerite podatke.");
  const command = parsed.data;

  try {
    const hash =
      command.intent === "promote" ? await confirmPromotion(actor, command.password) : undefined;

    if (
      (command.intent === "invite" || command.intent === "resend") &&
      !invitationLimiter.check(actor.id).ok
    ) {
      refuse("Previše poziva. Pokušajte ponovo za minutu.");
    }

    const { id: targetId, recipient } = await prisma.$transaction(async (tx) => {
      await checkAdministrator(tx, actor, hash);

      return changeUser(tx, command);
    });

    logger.info({ userId: actor.id, targetId, intent: command.intent }, "staff access updated");
    // Keep the invitation even when the mail provider is unavailable.
    const failed = recipient && !(await sendPasswordLink(recipient, "invite"));
    const toast = createActionToast(
      failed
        ? {
            action: "error",
            description: "Korisnik je sačuvan, ali poziv nije poslan. Odaberite „Ponovi poziv”.",
          }
        : { action: "update", description: messages[command.intent] },
    );

    return await redirectWithToast(href("/admin/korisnici"), toast);
  } catch (error) {
    if (error instanceof Refusal) return invalid(error.message);

    if (isPrismaKnownRequestError(error, "P2002")) {
      return invalid("Korisnik s tom e-mail adresom već postoji.");
    }

    throw error;
  }
}

const roleCommand = z.discriminatedUnion("intent", [
  z.object({ intent: z.literal("delete"), id }),
  z.object({
    intent: z.literal("save"),
    id: id.nullable(),
    name: z
      .string()
      .trim()
      .min(1, "Unesite naziv uloge.")
      .max(60, "Naziv može imati do 60 znakova."),
    permissions: z.array(permissionSchema).min(1, "Odaberite barem jednu dozvolu."),
  }),
]);

async function changeRole(tx: Tx, command: z.infer<typeof roleCommand>) {
  if (command.id === ADMIN_ID) refuse("Uloga Administrator je zaštićena.");
  const role = command.id
    ? await tx.role.findUnique({
        where: { id: command.id },
        select: { id: true, users: { select: { id: true, roles: staffSelect.roles } } },
      })
    : null;

  if (!role && command.id) refuse("Uloga nije pronađena.");

  if (command.intent === "delete") {
    if (role?.users.length) {
      refuse("Prvo promijenite uloge korisnika kojima je dodijeljena ova uloga.");
    }

    return tx.role.delete({ where: { id: command.id } });
  }

  const others = await tx.role.findMany({ select: { id: true, name: true } });

  if (
    others.some(
      (r) =>
        r.id !== command.id &&
        r.name.toLocaleLowerCase("bs") === command.name.toLocaleLowerCase("bs"),
    )
  ) {
    refuse("Uloga s tim nazivom već postoji.");
  }

  const create = [...new Set(command.permissions)].map((permission) => ({ permission }));

  if (!role) return tx.role.create({ data: { name: command.name, permissions: { create } } });
  const result = await tx.role.update({
    where: { id: role.id },
    data: { name: command.name, permissions: { deleteMany: {}, create } },
    select: roleSelect,
  });
  const affected = role.users.filter((user) =>
    accessChanged(
      user.roles,
      user.roles.map((assigned) => (assigned.id === role.id ? result : assigned)),
    ),
  );

  await revoke(
    tx,
    affected.map((user) => user.id),
  );

  return result;
}

export async function manageRole(actor: CurrentUser, form: FormData) {
  const parsed = roleCommand.safeParse({
    intent: form.get("intent"),
    id: form.get("id"),
    name: form.get("name"),
    permissions: form.getAll("permissions"),
  });

  if (!parsed.success) return invalid(parsed.error.issues[0]?.message ?? "Provjerite podatke.");
  const command = parsed.data;

  try {
    const role = await prisma.$transaction(async (tx) => {
      await checkAdministrator(tx, actor);

      return changeRole(tx, command);
    });

    logger.info(
      { userId: actor.id, roleId: role.id, intent: command.intent },
      "staff role updated",
    );

    return await redirectWithToast(
      href("/admin/uloge"),
      createActionToast(
        command.intent === "delete"
          ? { action: "delete", description: "Uloga je obrisana." }
          : { action: "update", description: "Uloga je sačuvana." },
      ),
    );
  } catch (error) {
    if (error instanceof Refusal) return invalid(error.message);

    if (isPrismaKnownRequestError(error, "P2002")) {
      return invalid("Uloga s tim nazivom već postoji.");
    }

    throw error;
  }
}
