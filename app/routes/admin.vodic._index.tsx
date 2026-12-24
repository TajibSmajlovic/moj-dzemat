import { href, Link } from "react-router";

import { Plus } from "lucide-react";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { Button } from "#app/components/ui/button";
import { adminUserContext } from "#app/features/auth/auth-context";
import { GuidesAdminList } from "#app/features/guides/admin/components/guides-admin-list";
import { reorderGuides } from "#app/features/guides/admin/guide-admin.server";
import { GuideListIntents } from "#app/features/guides/admin/guide-intents";
import { getAdminGuides } from "#app/features/guides/guides.server";
import { requireId } from "#app/lib/id";
import { parseIntent } from "#app/lib/intent";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";

import type { Route } from "./+types/admin.vodic._index";

export function meta() {
  return buildNoindexMeta("Vodič · Admin", ROBOTS_NOINDEX_NOFOLLOW);
}

export async function loader({ context }: Route.LoaderArgs) {
  context.get(adminUserContext);

  return { guides: await getAdminGuides() };
}

export async function action({ request, context }: Route.ActionArgs) {
  context.get(adminUserContext);
  const formData = await request.formData();

  parseIntent(formData, GuideListIntents);
  await reorderGuides(requireId(formData.get("order")).split(","));

  return { ok: true };
}

export default function AdminGuides({ loaderData }: Route.ComponentProps) {
  const { guides } = loaderData;

  return (
    <main className="mx-auto max-w-4xl px-3 py-6 sm:px-4 sm:py-8">
      <AdminPageHeader
        className="mb-6"
        title="Vodič"
        description="Kratke upute za pitanja koja ljudi najčešće postavljaju džematu."
        actions={
          guides.length > 0 ? (
            <Button asChild size="lg" className="gap-2 rounded-xl shadow-lg">
              <Link to={href("/admin/vodic/novi")}>
                <Plus className="h-5 w-5" aria-hidden="true" />
                Nova uputa
              </Link>
            </Button>
          ) : null
        }
      />
      <GuidesAdminList guides={guides} />
    </main>
  );
}
