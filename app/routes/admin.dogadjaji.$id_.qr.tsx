import { QrPoster } from "#app/components/admin/qr-poster";
import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { Alert, AlertDescription } from "#app/components/ui/alert";
import { BackLink } from "#app/components/ui/back-link";
import { adminUserContext } from "#app/features/auth/auth-context";
import { getAdminEvent } from "#app/features/posts/admin/event-admin.server";
import { currentEvent, eventsSummary } from "#app/features/posts/post-event";
import { adminEventHref, adminEventsHref, signupHref } from "#app/features/posts/post-routes";
import { getTodayYmd } from "#app/lib/date";
import { requireId } from "#app/lib/id";
import { invariantResponse } from "#app/lib/invariant";
import { ROBOTS_NOINDEX_NOFOLLOW, buildNoindexMeta } from "#app/lib/seo";
import { absoluteUrl } from "#app/lib/url";
import { env } from "#app/server/env.server";
import { qrCodeSvg } from "#app/server/qr-code.server";

import type { Route } from "./+types/admin.dogadjaji.$id_.qr";

export function meta() {
  return buildNoindexMeta("QR kod za prijavu · Admin", ROBOTS_NOINDEX_NOFOLLOW);
}

export async function loader({ context, params }: Route.LoaderArgs) {
  context.get(adminUserContext);

  const event = await getAdminEvent(requireId(params.id));

  invariantResponse(event?.signups, "Događaj ne prima prijave.", { status: 404 });

  const url = absoluteUrl(env().APP_URL, signupHref(event.id));

  return {
    eventId: event.id,
    isPublic: event.status === "published",
    poster: {
      title: event.title,
      details: eventsSummary(event.dates) ?? undefined,
      url,
      svg: qrCodeSvg(url),
      fileName: `prijava-${currentEvent(event.dates, getTodayYmd())?.day ?? event.slug}`,
    },
  };
}

export default function AdminEventQr({ loaderData }: Route.ComponentProps) {
  const { eventId, isPublic, poster } = loaderData;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 print:p-0">
      <h1 className="sr-only">QR kod za prijavu</h1>
      <div className="mb-6 print:hidden">
        <BackLink to={adminEventHref(eventId)} label="Nazad na događaj" />
      </div>
      {isPublic ? null : (
        <Alert variant="warning" role="status" className="mb-5 print:hidden">
          <AlertDescription>
            Događaj nije objavljen, pa kod trenutno vodi na stranicu koja nije dostupna.
          </AlertDescription>
        </Alert>
      )}
      <QrPoster {...poster} callToAction="Skenirajte i prijavite dolazak" />
    </main>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return (
    <SegmentErrorBoundary
      error={error}
      tone="admin"
      backTo={adminEventsHref()}
      backLabel="Nazad na događaje"
    />
  );
}
