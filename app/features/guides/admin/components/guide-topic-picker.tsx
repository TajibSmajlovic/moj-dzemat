import { Baby, BookOpen, CreditCard, Heart, Moon, Plus, type LucideIcon } from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { AdminRow } from "#app/components/admin/admin-row";
import { ChoiceCard } from "#app/components/admin/choice-card";
import { VisibilityNote } from "#app/components/admin/visibility-note";
import {
  GUIDE_TOPICS,
  isGuideTopic,
  type GuideTopicId,
} from "#app/features/guides/admin/guide-topics";
import { adminGuideHref, newGuideHref, OTHER_TOPIC } from "#app/features/guides/guide-routes";
import type { AdminGuideRow } from "#app/features/guides/guides.server";

const TOPIC_ICON: Record<GuideTopicId, LucideIcon> = {
  "smrtni-slucaj": Moon,
  vjencanje: Heart,
  akika: Baby,
  mekteb: BookOpen,
  clanarina: CreditCard,
};

/** First step of a new guide. A topic that already has a guide opens that guide instead. */
export function GuideTopicPicker({
  guides,
}: {
  guides: Pick<AdminGuideRow, "id" | "title" | "topic" | "visibility">[];
}) {
  const written = guides.filter(({ topic }) => topic !== null);
  const open = Object.keys(GUIDE_TOPICS)
    .filter(isGuideTopic)
    .filter((id) => written.every(({ topic }) => topic !== id));

  return (
    <div className="space-y-8">
      <section aria-labelledby="topic-heading" className="space-y-4">
        <h2 id="topic-heading" className="font-display text-foreground text-lg font-semibold">
          O čemu je uputa?
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {open.map((id) => (
            <ChoiceCard
              key={id}
              to={newGuideHref(id)}
              icon={TOPIC_ICON[id]}
              title={GUIDE_TOPICS[id].label}
              description={GUIDE_TOPICS[id].text.summary}
            />
          ))}
          <ChoiceCard
            open
            to={newGuideHref(OTHER_TOPIC)}
            icon={Plus}
            title="Druga tema"
            description="Počnite od prazne forme."
          />
        </ul>
      </section>

      {written.length > 0 ? (
        <section aria-labelledby="written-topics-heading">
          <h2
            id="written-topics-heading"
            className="font-display text-foreground text-lg font-semibold"
          >
            Već napravljeno
          </h2>
          <p className="text-muted-foreground mt-1 mb-3 text-sm">Otvorite uputu da je uredite.</p>
          <AdminPanel>
            <ul className="divide-border divide-y">
              {written.map(({ id, title, visibility }) => (
                <AdminRow
                  key={id}
                  to={adminGuideHref(id)}
                  title={title}
                  status={<VisibilityNote visibility={visibility} />}
                />
              ))}
            </ul>
          </AdminPanel>
        </section>
      ) : null}
    </div>
  );
}
