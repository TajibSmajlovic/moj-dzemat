import type { ReactNode } from "react";

import { CalendarDays, Clock, MapPin, type LucideIcon } from "lucide-react";

import { Badge } from "#app/components/ui/badge";
import { eventTimeLabel, type PostEvent } from "#app/features/posts/post-event";
import { cn } from "#app/lib/cn";
import { formatYmdWithWeekday } from "#app/lib/date";

type EventDate = PostEvent & { past: boolean };

type EventDatesProps<Event extends EventDate> = {
  events: Event[];
  /** What a visitor can do about one date, beside it. */
  renderAction?: (event: Event) => ReactNode;
};

/** When and where an event takes place. A place that all the dates share is said once, below them. */
export function EventDates<Event extends EventDate>({
  events,
  renderAction,
}: EventDatesProps<Event>) {
  const several = events.length > 1;
  const places = new Set(events.map(({ location }) => location));
  const sharedPlace = several && places.size === 1 ? events[0]?.location : null;

  return (
    <div className="max-w-md space-y-3">
      <ul className="space-y-3">
        {events.map((event) => {
          const { id, day, time, location, past } = event;
          const timeLabel = eventTimeLabel(time);

          return (
            <li
              key={id}
              className={cn(
                "flex flex-wrap items-center gap-x-3 gap-y-2",
                past && "text-muted-foreground",
              )}
            >
              <div className="min-w-0 flex-1 basis-40 space-y-1.5">
                <div className="flex items-start gap-2 font-semibold">
                  <CalendarDays className="text-primary mt-1 size-4 shrink-0" aria-hidden="true" />
                  <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <time dateTime={day} className="first-letter:uppercase">
                      {formatYmdWithWeekday(day)}
                    </time>
                    {past ? <Badge className="bg-muted">Završeno</Badge> : null}
                  </p>
                </div>
                {timeLabel ? <Fact Icon={Clock}>{timeLabel}</Fact> : null}
                {location && !sharedPlace ? <Fact Icon={MapPin}>{location}</Fact> : null}
              </div>
              {renderAction?.(event)}
            </li>
          );
        })}
      </ul>
      {sharedPlace ? <Fact Icon={MapPin}>{sharedPlace}</Fact> : null}
    </div>
  );
}

function Fact({ Icon, children }: { Icon: LucideIcon; children: string }) {
  return (
    <p className="flex items-start gap-2 text-sm">
      <Icon className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span className="first-letter:uppercase">{children}</span>
    </p>
  );
}
