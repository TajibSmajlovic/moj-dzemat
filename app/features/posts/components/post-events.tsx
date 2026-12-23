import type { ReactNode } from "react";

import { CalendarDays, Clock, MapPin } from "lucide-react";

import { CalendarMenu } from "#app/components/calendar-menu";
import { Badge } from "#app/components/ui/badge";
import { eventTimeLabel, type PostEvent } from "#app/features/posts/post-event";
import type { CalendarLinks } from "#app/lib/calendar-entry";
import { cn } from "#app/lib/cn";
import { formatYmdWithWeekday } from "#app/lib/date";

export type PostEventView = PostEvent & {
  past: boolean;
  /** Subscribers will still be reminded of it. */
  reminderAhead: boolean;
  /** `null` when there is nothing to save: the event has passed or is not public. */
  calendar: CalendarLinks | null;
};

export function PostEvents({
  events,
  reminderOffer,
}: {
  events: PostEventView[];
  /** Shown beside each event that subscribers will be reminded of. */
  reminderOffer?: ReactNode;
}) {
  if (events.length === 0) return null;

  return (
    <section aria-label="Termini" className="mb-6">
      <ul className="border-border/60 bg-card divide-border/60 divide-y rounded-xl border shadow-xs">
        {events.map((event) => (
          <PostEventRow
            key={event.id}
            event={event}
            reminderOffer={event.reminderAhead ? reminderOffer : null}
          />
        ))}
      </ul>
    </section>
  );
}

function PostEventRow({
  event,
  reminderOffer,
}: {
  event: PostEventView;
  reminderOffer: ReactNode;
}) {
  const { day, time, location, past, calendar } = event;
  const dayLabel = formatYmdWithWeekday(day);
  const timeLabel = eventTimeLabel(time);

  return (
    <li
      className={cn("space-y-1.5 px-4 py-3 wrap-anywhere sm:px-5", past && "text-muted-foreground")}
    >
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
        <CalendarDays className="text-primary h-4 w-4 shrink-0" aria-hidden="true" />
        <time dateTime={day} className="first-letter:uppercase">
          {dayLabel}
        </time>
        {past ? <Badge className="bg-muted">Završeno</Badge> : null}
      </p>
      {timeLabel ? (
        <p className="flex items-start gap-2 text-sm">
          <Clock className="text-primary mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="first-letter:uppercase">{timeLabel}</span>
        </p>
      ) : null}
      {location ? (
        <p className="flex items-start gap-2 text-sm">
          <MapPin className="text-primary mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{location}</span>
        </p>
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 empty:hidden">
        {calendar ? <CalendarMenu eventName={dayLabel} links={calendar} /> : null}
        {reminderOffer}
      </div>
    </li>
  );
}
