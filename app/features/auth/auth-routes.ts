import { href, matchPath, type Register } from "react-router";

import type { Access, Permission } from "#app/features/auth/access";

// The server-only TypeScript project does not include router typegen.
type AdminPath = Register extends { pages: infer Pages }
  ? Extract<keyof Pages, `/admin${string}`>
  : `/admin${string}`;
type Requirement = Permission | "administrator" | "staff";

// Match the router's resolved pattern, including resource and nested data requests.
const policy = {
  "/admin": "staff",
  "/admin/prisutni": "staff",
  "/admin/objave": "content",
  "/admin/objave/nova": "content",
  "/admin/objave/:id": "content",
  "/admin/objave/:id/pregled": "content",
  "/admin/dogadjaji": "content",
  "/admin/dogadjaji/:id": "content",
  "/admin/dogadjaji/:id/qr": "content",
  "/admin/vazni-datumi": "content",
  "/admin/obavijesna-traka": "content",
  "/admin/vodic": "content",
  "/admin/vodic/novi": "content",
  "/admin/vodic/:id": "content",
  "/admin/vodic/:id/pregled": "content",
  "/admin/projekti": "projects",
  "/admin/projekti/novi": "projects",
  "/admin/projekti/:id": "projects",
  "/admin/projekti/:id/qr": "projects",
  "/admin/projekti/:id/pregled": "projects",
  "/admin/projekti/:id/faze": "projects",
  "/admin/projekti/:id/prikupljanje": "projects",
  "/admin/projekti/:id/fotografije": "projects",
  "/admin/projekti/:id/novosti": "projects",
  "/admin/pitanja": "questions",
  "/admin/pitanja/:id": "questions",
  "/admin/namazi": "prayer-times",
  "/admin/kontakt": "administrator",
  "/admin/korisnici": "administrator",
  "/admin/uloge": "administrator",
} satisfies Record<AdminPath, Requirement>;

const routes = new Map<string, Requirement>(Object.entries(policy));

export function canOpen(access: Access, pattern: string) {
  const requirement = routes.get(pattern);

  if (!requirement) return false;
  if (requirement === "administrator") return access.administrator;

  return requirement === "staff" || access.permissions.includes(requirement);
}

export function landingPage(access: Access, requested?: string) {
  if (requested?.startsWith("/admin") && !requested.includes("\\")) {
    const path = new URL(requested, "https://local.invalid").pathname;

    for (const pattern of routes.keys()) {
      if (matchPath(pattern, path) && canOpen(access, pattern)) return requested;
    }
  }

  const destinations = {
    content: href("/admin/objave"),
    projects: href("/admin/projekti"),
    questions: href("/admin/pitanja"),
    "prayer-times": href("/admin/namazi"),
  };
  const [first] = access.permissions;

  return first ? destinations[first] : href("/");
}

export function passwordResetHref(token: string): string {
  return href("/nova-lozinka/:token", { token });
}
