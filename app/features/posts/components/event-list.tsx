import { ArrowRight } from "lucide-react";

import { DateTile } from "#app/components/date-tile";
import { Button } from "#app/components/ui/button";
import { ShowMore } from "#app/components/ui/show-more";
import { currentEvent, whenAndWhere } from "#app/features/posts/post-event";
import type { PublicEvent } from "#app/features/posts/post-events.server";
import { postHref } from "#app/features/posts/post-routes";
import { formatYmdLong } from "#app/lib/date";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

const VISIBLE_PAST_EVENTS = 6;

type EventListProps = { upcoming: PublicEvent[]; past: PublicEvent[]; todayYmd: string };

/** What is coming, the soonest first, and what has been. */
export function EventList({ upcoming, past, todayYmd }: EventListProps) {
  const earlier = past.slice(VISIBLE_PAST_EVENTS);

  return (
    <div className="space-y-10">
      <section aria-labelledby="upcoming-events-heading">
        <h2 id="upcoming-events-heading" className="font-display mb-3 text-xl font-semibold">
          Naredni
        </h2>
        {upcoming.length > 0 ? (
          <EventGrid events={upcoming} todayYmd={todayYmd} />
        ) : (
          <p className="text-muted-foreground">Trenutno nema najavljenih događaja.</p>
        )}
      </section>

      {past.length > 0 ? (
        <section aria-labelledby="past-events-heading">
          <h2 id="past-events-heading" className="font-display mb-3 text-xl font-semibold">
            Prošli
          </h2>
          <EventGrid events={past.slice(0, VISIBLE_PAST_EVENTS)} todayYmd={todayYmd} />
          {earlier.length > 0 ? (
            <ShowMore variant="text" label={`Prikaži još (${earlier.length})`}>
              <div className="pt-3.5 sm:pt-4">
                <EventGrid events={earlier} todayYmd={todayYmd} />
              </div>
            </ShowMore>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

function EventGrid({ events, todayYmd }: { events: PublicEvent[]; todayYmd: string }) {
  return (
    <ul className="grid grid-cols-1 gap-3.5 sm:gap-4 lg:grid-cols-2">
      {events.map((event) => (
        <EventCard key={event.id} event={event} todayYmd={todayYmd} />
      ))}
    </ul>
  );
}

function EventCard({ event, todayYmd }: { event: PublicEvent; todayYmd: string }) {
  const { slug, title, excerpt, dates, signupHref } = event;
  const day = currentEvent(dates, todayYmd)?.day;

  if (!day) return null;

  const passed = day < todayYmd;

  return (
    <li className="group border-border bg-card relative flex min-w-0 flex-col gap-3 rounded-2xl border p-4 wrap-anywhere shadow-sm transition-shadow hover:shadow-md motion-reduce:transition-none sm:p-5">
      <div className="flex items-start gap-4">
        <DateTile day={day} past={passed} />
        <div className="min-w-0">
          <h3 className="font-display group-hover:text-primary text-lg leading-snug font-semibold text-pretty transition-colors">
            <PublicTransitionLink
              id={`post-card-${slug}`}
              to={postHref(slug)}
              prefetch="viewport"
              state={{ fromList: true }}
              className="focus-visible:after:ring-ring after:absolute after:inset-0 after:rounded-2xl focus:outline-none focus-visible:after:ring-2"
            >
              {title}
            </PublicTransitionLink>
          </h3>
          <p className="text-muted-foreground mt-1 text-sm">
            {passed ? `${formatYmdLong(day)} ` : null}
            {whenAndWhere(dates)}
          </p>
        </div>
      </div>
      {passed ? null : <p className="text-muted-foreground line-clamp-2 text-sm">{excerpt}</p>}
      {signupHref ? (
        <Button
          asChild
          variant="soft"
          className="relative mt-auto min-h-11 w-full whitespace-normal"
        >
          <PublicTransitionLink to={signupHref}>
            Prijavite dolazak
            <span className="sr-only">: {title}</span>
            <ArrowRight aria-hidden="true" />
          </PublicTransitionLink>
        </Button>
      ) : null}
    </li>
  );
}
