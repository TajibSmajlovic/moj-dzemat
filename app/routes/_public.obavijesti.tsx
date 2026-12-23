import { href } from "react-router";

import { PageMain } from "#app/components/layout/page-main";
import { BackButton } from "#app/components/ui/back-link";
import { WebPushCard } from "#app/features/web-push/components/web-push-card";
import { requestedCategory } from "#app/features/web-push/preferences";
import { formatPageTitle } from "#app/lib/branding";
import { buildNoindexMeta, ROBOTS_NOINDEX_FOLLOW } from "#app/lib/seo";

import type { Route } from "./+types/_public.obavijesti";

export function meta() {
  return buildNoindexMeta(formatPageTitle("Obavijesti"), ROBOTS_NOINDEX_FOLLOW);
}

export function loader({ url }: Route.LoaderArgs) {
  return { requested: requestedCategory(url.searchParams) };
}

export default function NotificationSettingsPage({
  loaderData: { requested },
}: Route.ComponentProps) {
  return (
    <PageMain className="max-w-2xl py-3 sm:py-6">
      <BackButton fallback={href("/")} />

      <h1 className="font-display text-foreground mt-3 text-2xl font-semibold text-balance sm:text-3xl">
        Obavijesti na ovom uređaju
      </h1>
      <p className="text-muted-foreground mt-1 mb-5 text-sm leading-relaxed sm:text-base">
        Odaberite šta želite da vam džemat javi. Postavke vrijede samo za telefon ili računar koji
        sada koristite.
      </p>

      <p className="hidden text-sm noscript:block">
        Za uključivanje obavijesti potreban je JavaScript.
      </p>
      <div className="noscript:hidden">
        {/* Another offer on the same page starts from its own choice. */}
        <WebPushCard key={requested} requested={requested} />
      </div>
    </PageMain>
  );
}
