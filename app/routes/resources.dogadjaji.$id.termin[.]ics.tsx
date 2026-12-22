import { toPostEvent } from "#app/features/posts/post-event";
import { eventCalendarEntry } from "#app/features/posts/post-event-calendar";
import { postEventSelect } from "#app/features/posts/post-events.server";
import { calendarFile } from "#app/lib/calendar-entry";
import { invariantResponse } from "#app/lib/invariant";
import { ROBOTS_NOINDEX_NOFOLLOW } from "#app/lib/seo";
import { prisma } from "#app/server/db.server";
import { env } from "#app/server/env.server";

import type { Route } from "./+types/resources.dogadjaji.$id.termin[.]ics";

/**
   The calendar file of one event. Served inline, because Safari on iPhone
   offers to add an inline calendar file and only saves an attached one.
 */
export async function loader({ params }: Route.LoaderArgs) {
  const row = await prisma.postEvent.findFirst({
    where: { id: params.id, post: { status: "published" } },
    select: { ...postEventSelect, post: { select: { id: true, title: true, updatedAt: true } } },
  });

  invariantResponse(row, "Termin nije pronađen.", { status: 404 });

  const entry = eventCalendarEntry({
    event: toPostEvent(row),
    post: row.post,
    siteUrl: env().APP_URL,
  });

  return new Response(calendarFile(entry), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="termin.ics"',
      "Cache-Control": "no-store",
      "X-Robots-Tag": ROBOTS_NOINDEX_NOFOLLOW,
    },
  });
}

// Do not add an `ErrorBoundary` or a default export: React Router would then
// answer with HTML instead of the file.
