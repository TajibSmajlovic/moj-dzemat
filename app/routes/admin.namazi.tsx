import { data, href, useNavigation } from "react-router";

import { parseWithZod } from "@conform-to/zod/v4";
import { Clock } from "lucide-react";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { Alert, AlertDescription } from "#app/components/ui/alert";
import { adminUserContext } from "#app/features/auth/auth-context";
import { PrayerTimesForm } from "#app/features/prayer-times/admin/components/prayer-times-form";
import { PrayerTimesStrip } from "#app/features/prayer-times/components/prayer-times-strip";
import { shownPrayers } from "#app/features/prayer-times/prayer-times";
import { PrayerTimesSchema } from "#app/features/prayer-times/prayer-times-schema";
import {
  getLastSaved,
  getPrayerTimes,
  savePrayerTimes,
} from "#app/features/prayer-times/prayer-times.server";
import { formatYmdLong, getTodayYmd } from "#app/lib/date";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";
import { createActionToast } from "#app/lib/toast";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.namazi";

export function meta() {
  return buildNoindexMeta("Namazi u džamiji · Admin", ROBOTS_NOINDEX_NOFOLLOW);
}

export async function loader({ context }: Route.LoaderArgs) {
  context.get(adminUserContext);
  const [times, lastSaved] = await Promise.all([getPrayerTimes(), getLastSaved()]);

  return { times, lastSaved, shownToday: shownPrayers(times, getTodayYmd()) };
}

export async function action({ request, context }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const submission = parseWithZod(await request.formData(), { schema: PrayerTimesSchema });

  if (submission.status !== "success") {
    return data({ result: submission.reply() }, { status: 400 });
  }

  await savePrayerTimes(submission.value, user.id);

  return redirectWithToast(
    href("/admin/namazi"),
    createActionToast({ action: "update", description: "Vremena namaza su sačuvana." }),
  );
}

export default function AdminPrayerTimes({ actionData, loaderData }: Route.ComponentProps) {
  const { times, lastSaved, shownToday } = loaderData;
  const navigation = useNavigation();

  return (
    <main className="mx-auto max-w-4xl px-3 py-6 sm:px-4 sm:py-8">
      <AdminPageHeader
        className="mb-6"
        title="Namazi u džamiji"
        description="Vremena koja džemat sam određuje. Prazan namaz se ne prikazuje na stranici."
      />

      {lastSaved?.checkSabah ? (
        <Alert variant="warning" role="status" className="mb-6">
          <Clock aria-hidden="true" />
          <AlertDescription>
            Vremena nisu mijenjana duže od dva mjeseca. Provjerite sabah. Ako je i dalje tačan, samo
            sačuvajte izmjene i podsjetnik nestaje.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="border-border mb-6 overflow-hidden rounded-2xl border shadow-sm">
        <div className="bg-card text-muted-foreground flex flex-wrap justify-between gap-x-4 gap-y-1 px-4 py-2 text-xs font-medium">
          <p>
            {shownToday.length > 0
              ? "Posjetioci danas vide na početnoj:"
              : "Posjetioci danas ne vide traku s vremenima, jer nijedno nije uneseno za danas."}
          </p>
          {lastSaved ? <p>Zadnji put sačuvano {formatYmdLong(lastSaved.day)}</p> : null}
        </div>
        <PrayerTimesStrip prayers={shownToday} />
      </div>

      <PrayerTimesForm
        key={JSON.stringify(times)}
        times={times}
        lastResult={actionData?.result ?? null}
        submitting={navigation.state === "submitting"}
      />
    </main>
  );
}
