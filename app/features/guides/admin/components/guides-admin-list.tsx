import { useState } from "react";
import { href, Link } from "react-router";

import { BookOpen, Plus } from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { AdminRow } from "#app/components/admin/admin-row";
import { MoveButtons, ReorderToggle, useSavedOrder } from "#app/components/admin/reorder";
import { VisibilityNote } from "#app/components/admin/visibility-note";
import { EmptyState } from "#app/components/empty-state";
import { Button } from "#app/components/ui/button";
import { GuideListIntents } from "#app/features/guides/admin/guide-intents";
import { adminGuideHref } from "#app/features/guides/guide-routes";
import type { AdminGuideRow } from "#app/features/guides/guides.server";
import { dateToYmd, formatYmdLong } from "#app/lib/date";

export function GuidesAdminList({ guides }: { guides: AdminGuideRow[] }) {
  const [reordering, setReordering] = useState(false);
  const { ordered, exchange } = useSavedOrder(guides, GuideListIntents.Reorder);

  if (guides.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        heading="Još nema uputa"
        description="Za smrtni slučaj, vjenčanje, akiku, mekteb i članarinu tekst je već pripremljen. Vi dopunite ono što važi u vašem džematu."
        action={
          <Button asChild size="lg">
            <Link to={href("/admin/vodic/novi")}>
              <Plus className="h-5 w-5" aria-hidden="true" />
              Nova uputa
            </Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">Posjetioci vide upute ovim redom.</p>
        {guides.length > 1 ? (
          <ReorderToggle reordering={reordering} onToggle={() => setReordering(!reordering)} />
        ) : null}
      </div>

      <AdminPanel>
        <ol className="divide-border divide-y" aria-label="Upute">
          {ordered.map((guide, index) => (
            <AdminRow
              key={guide.id}
              to={adminGuideHref(guide.id)}
              title={guide.title}
              controls={
                reordering ? (
                  <MoveButtons
                    name={guide.title}
                    index={index}
                    count={ordered.length}
                    exchange={exchange}
                  />
                ) : null
              }
            >
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <VisibilityNote visibility={guide.visibility} />
                <span className="text-muted-foreground text-xs">
                  {guide.reviewedOn
                    ? `Provjereno ${formatYmdLong(dateToYmd(guide.reviewedOn))}`
                    : "Još nije provjereno"}
                </span>
              </div>
            </AdminRow>
          ))}
        </ol>
      </AdminPanel>
    </div>
  );
}
