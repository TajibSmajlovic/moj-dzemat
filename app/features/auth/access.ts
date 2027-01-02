import { z } from "zod";

export const ADMIN_ID = "administrator";
export const ADMIN_ROLE = { id: ADMIN_ID, name: "Administrator" };

export const permissionSchema = z.enum(["content", "projects", "questions", "prayer-times"]);
export type Permission = z.infer<typeof permissionSchema>;

export const PERMISSIONS = {
  content: {
    name: "Sadržaj",
    description: "Objave, događaji, imena prijavljenih, vodič, važni datumi i slanje obavijesti.",
  },
  projects: { name: "Projekti", description: "Svi projekti, prikupljeni iznosi i načini uplate." },
  questions: {
    name: "Pitanja i odgovori",
    description:
      "Čitanje i uređivanje svih pitanja, uključujući neobjavljena, i odgovaranje na njih.",
  },
  "prayer-times": { name: "Namazi", description: "Vrijeme namaza u džamiji." },
} satisfies Record<Permission, { name: string; description: string }>;
export type Access = { administrator: boolean; permissions: Permission[] };

type Grant = { id: string; permissions: { permission: string }[] };

export function accessFor(roles: Grant[]): Access {
  const administrator = roles.some((role) => role.id === ADMIN_ID);
  const granted = new Set(roles.flatMap((role) => role.permissions.map((p) => p.permission)));
  const permissions = permissionSchema.options.filter((key) => administrator || granted.has(key));

  return { administrator, permissions };
}
