import { Link } from "react-router";

import { Plus } from "lucide-react";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { Button } from "#app/components/ui/button";
import { adminUserContext } from "#app/features/auth/auth-context";
import { EventsAdminList } from "#app/features/posts/admin/components/events-admin-list";
import { getAdminEvents } from "#app/features/posts/admin/event-admin.server";
import { adminNewPostHref } from "#app/features/posts/post-routes";
import { getTodayYmd } from "#app/lib/date";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";

import type { Route } from "./+types/admin.dogadjaji._index";

export function meta() {
  return buildNoindexMeta("Događaji · Admin", ROBOTS_NOINDEX_NOFOLLOW);
}

export async function loader({ context }: Route.LoaderArgs) {
  context.get(adminUserContext);

  return { events: await getAdminEvents(), todayYmd: getTodayYmd() };
}

export default function AdminEvents({ loaderData }: Route.ComponentProps) {
  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <AdminPageHeader
        title="Događaji"
        description="Iftari, predavanja, izleti i sve na što ljudi dolaze."
        actions={
          // Without events the empty list offers the same step.
          loaderData.events.length > 0 ? (
            <Button asChild size="lg" className="gap-2 rounded-xl shadow-lg">
              <Link to={adminNewPostHref({ type: "dogadjaj" })}>
                <Plus className="h-5 w-5" aria-hidden="true" />
                Novi događaj
              </Link>
            </Button>
          ) : null
        }
      />
      <EventsAdminList {...loaderData} />
    </main>
  );
}
