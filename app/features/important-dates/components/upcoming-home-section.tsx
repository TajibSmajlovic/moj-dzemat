import type { ReactNode } from "react";

import { Clock, MapPin } from "lucide-react";

import { CalendarMenu } from "#app/components/calendar-menu";
import { ShowMore } from "#app/components/ui/show-more";
import type { UpcomingEntry } from "#app/features/important-dates/upcoming";
import { cn } from "#app/lib/cn";
import { formatYmdDayMonth, formatYmdLong, getYmdBadgeParts } from "#app/lib/date";
import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

const VISIBLE_ENTRIES = 4;

type Props = {
  entries: UpcomingEntry[];
  todayYmd: string;
  /** The important date a notification opened, and its day. */
  selectedId?: string | null;
  selectedDay?: string | null;
  action?: ReactNode;
};

export function UpcomingHomeSection({ entries, todayYmd, selectedId, selectedDay, action }: Props) {
  if (entries.length === 0) {
    return null;
  }

  const selected = entries.find(
    (entry) => !entry.announcement && entry.key === selectedId && entry.day === selectedDay,
  );
  const visible = entries.slice(0, VISIBLE_ENTRIES);
  const rest = entries.slice(VISIBLE_ENTRIES);

  return (
    <section
      aria-labelledby="upcoming-home-heading"
      className="border-border/60 mt-8 grid grid-cols-1 gap-6 border-t pt-8 wrap-anywhere sm:mt-10 sm:pt-10 lg:grid-cols-[0.9fr_2fr] lg:gap-8"
    >
      <div className="space-y-3">
        <p className="text-gold-foreground text-xs font-semibold tracking-[0.14em] uppercase">
          Nadolazeći datumi
        </p>
        <h2
          id="upcoming-home-heading"
          className="font-display text-foreground text-2xl leading-tight font-semibold text-balance sm:text-3xl"
        >
          Događaji i važni datumi
        </h2>
        <p className="text-muted-foreground text-sm leading-6 sm:text-base sm:leading-7">
          Pogledajte šta nas očekuje u narednih 12 mjeseci.
        </p>
        {action}
      </div>

      <div className="border-border/60 bg-card @container self-start rounded-xl border shadow-xs">
        <EntryList entries={visible} todayYmd={todayYmd} selected={selected} />

        {rest.length > 0 ? (
          <ShowMore
            label={`Prikaži još (${rest.length})`}
            open={selected !== undefined && rest.includes(selected)}
          >
            <div className="border-border/60 border-t">
              <EntryList entries={rest} todayYmd={todayYmd} selected={selected} />
            </div>
          </ShowMore>
        ) : null}
      </div>
    </section>
  );
}

function EntryList({
  entries,
  todayYmd,
  selected,
}: Pick<Props, "entries" | "todayYmd"> & { selected: UpcomingEntry | undefined }) {
  return (
    <ul className="divide-border/60 divide-y">
      {entries.map((entry) => (
        <EntryRow key={entry.key} entry={entry} todayYmd={todayYmd} selected={selected === entry} />
      ))}
    </ul>
  );
}

function relativeDay(date: string, today: string) {
  const days = (Date.parse(date) - Date.parse(today)) / 86_400_000;

  if (days === 0) return "Danas";
  if (days === 1) return "Sutra";

  return `Za ${days} ${days % 10 === 1 && days % 100 !== 11 ? "dan" : "dana"}`;
}

function laterDaysLabel(days: string[]) {
  const names = days.map((day) => formatYmdDayMonth(day)).join(", ");

  return days.length === 1 ? `Još jedan termin: ${names}` : `Još ${days.length} termina: ${names}`;
}

function EntryRow({
  entry,
  todayYmd,
  selected,
}: {
  entry: UpcomingEntry;
  todayYmd: string;
  selected: boolean;
}) {
  const { day, title, description, timeLabel, location, laterDays, announcement } = entry;
  const badge = getYmdBadgeParts(day);

  return (
    <li
      id={selected ? "vazan-datum" : undefined}
      className={cn(
        "flex items-start gap-4 p-4 sm:px-5 @max-[13rem]:flex-col",
        selected && "bg-primary/5 scroll-mt-32",
      )}
    >
      {badge ? (
        <time
          dateTime={day}
          aria-label={formatYmdLong(day)}
          className="bg-primary/10 flex w-16 shrink-0 flex-col items-center rounded-lg px-2 py-2 text-center"
        >
          <span className="text-gold-foreground text-[0.65rem] font-semibold tracking-[0.12em] uppercase">
            {badge.month}
          </span>
          <span className="text-primary text-2xl leading-none font-bold tabular-nums">
            {badge.day}
          </span>
          <span className="text-muted-foreground mt-0.5 text-[0.65rem] font-medium uppercase">
            {badge.weekday}
          </span>
        </time>
      ) : null}

      <div className="min-w-0 flex-1 space-y-1 self-center">
        <p className="text-primary text-xs font-semibold">
          {relativeDay(day, todayYmd)}{" "}
          <span className="text-muted-foreground font-normal">· {formatYmdLong(day)}</span>
        </p>
        <h3 className="font-display text-foreground leading-snug font-semibold text-pretty">
          {announcement ? (
            <PublicTransitionLink
              to={announcement.href}
              prefetch="intent"
              className="hover:text-primary focus-visible:ring-ring rounded-sm underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2"
            >
              {title}
            </PublicTransitionLink>
          ) : (
            title
          )}
        </h3>
        {timeLabel || location ? (
          <p className="text-foreground/90 flex flex-wrap gap-x-4 gap-y-1 text-sm leading-6">
            {timeLabel ? (
              <span className="flex items-start gap-1.5">
                <Clock className="text-primary mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="first-letter:uppercase">{timeLabel}</span>
              </span>
            ) : null}
            {location ? (
              <span className="flex min-w-0 items-start gap-1.5">
                <MapPin className="text-primary mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0">{location}</span>
              </span>
            ) : null}
          </p>
        ) : null}
        {laterDays.length > 0 ? (
          <p className="text-muted-foreground text-sm">{laterDaysLabel(laterDays)}</p>
        ) : null}
        {description ? (
          <p
            className={cn(
              "text-muted-foreground text-sm leading-6 text-pretty",
              !selected && "line-clamp-2",
            )}
          >
            {description}
          </p>
        ) : null}
        {announcement ? <CalendarMenu eventName={title} links={announcement.calendar} /> : null}
      </div>
    </li>
  );
}
