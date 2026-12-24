import type { EventPrayer, PostEvent as PostEventRow } from "#generated/prisma/client";

import {
  clockLabel,
  dateToYmd,
  formatYmdDayMonthGenitive,
  formatYmdWithWeekday,
  getTodayYmd,
} from "#app/lib/date";
import { countLabel } from "#app/lib/plural";

/**
   Times an event announced by a post takes place. A post can have several,
   and each states its time in one of three ways. "After a prayer" keeps the
   prayer's name: its clock time follows the season, so nothing here turns it
   into one.
 */

export type EventTime =
  | { kind: "clock"; start: number; end: number | null } // Sarajevo minutes after midnight
  | { kind: "prayer"; prayer: EventPrayer }
  | { kind: "unstated" };

export type PostEvent = {
  id: string;
  day: string; // "YYYY-MM-DD"
  time: EventTime;
  location: string | null;
};

type StoredEventTime = Pick<PostEventRow, "startMinute" | "endMinute" | "afterPrayer">;
type StoredEvent = StoredEventTime & Pick<PostEventRow, "id" | "day" | "location">;

/**
   "Poslije podne" alone means "in the afternoon", so that label names the
   prayer. `position` only orders events of the same day. It is a rough minute
   of the day and must never be shown or exported.
 */
const PRAYERS = {
  sabah: { label: "poslije sabaha", position: 6 * 60 },
  podne: { label: "poslije podne-namaza", position: 13 * 60 },
  dzuma: { label: "poslije džume", position: 13 * 60 },
  ikindija: { label: "poslije ikindije", position: 16 * 60 },
  aksam: { label: "poslije akšama", position: 19 * 60 },
  jacija: { label: "poslije jacije", position: 21 * 60 },
  teravija: { label: "poslije teravije", position: 22 * 60 },
} as const satisfies Record<EventPrayer, { label: string; position: number }>;

export const EVENT_PRAYERS = [
  "sabah",
  "podne",
  "dzuma",
  "ikindija",
  "aksam",
  "jacija",
  "teravija",
] as const satisfies readonly EventPrayer[];

export function toPostEvent({ id, day, location, ...time }: StoredEvent): PostEvent {
  return { id, day: dateToYmd(day), time: toEventTime(time), location };
}

function toEventTime({ startMinute, endMinute, afterPrayer }: StoredEventTime): EventTime {
  if (afterPrayer) return { kind: "prayer", prayer: afterPrayer };
  if (startMinute !== null) return { kind: "clock", start: startMinute, end: endMinute };

  return { kind: "unstated" };
}

export function toStoredEventTime(time: EventTime): StoredEventTime {
  return {
    startMinute: time.kind === "clock" ? time.start : null,
    endMinute: time.kind === "clock" ? time.end : null,
    afterPrayer: time.kind === "prayer" ? time.prayer : null,
  };
}

export function prayerLabel(prayer: EventPrayer): string {
  return PRAYERS[prayer].label;
}

/** "09:00–13:00", "u 09:00", "poslije jacije", or `null` when no time is stated. */
export function eventTimeLabel(time: EventTime): string | null {
  switch (time.kind) {
    case "clock": {
      return time.end === null
        ? `u ${clockLabel(time.start)}`
        : `${clockLabel(time.start)}–${clockLabel(time.end)}`;
    }
    case "prayer": {
      return prayerLabel(time.prayer);
    }
    case "unstated": {
      return null;
    }
  }
}

/** "subota, 2. januar 2027. · 09:00–13:00 · Mekteb" */
export function eventLine({ day, time, location }: PostEvent): string {
  return [formatYmdWithWeekday(day), eventTimeLabel(time), location].filter(Boolean).join(" · ");
}

export type EventDays = { startsOn: string; endsOn: string };

/** The first and the last day of a post's events, or `null` without any. */
export function eventDays(events: Pick<PostEvent, "day">[]): EventDays | null {
  const days = events.map(({ day }) => day).sort((left, right) => left.localeCompare(right));
  const [startsOn, endsOn] = [days.at(0), days.at(-1)];

  return startsOn && endsOn ? { startsOn, endsOn } : null;
}

/** The next event that has not passed, or the last one when all have. Expects them in order. */
export function currentEvent<Event extends Pick<PostEvent, "day">>(
  events: Event[],
  today: string,
): Event | undefined {
  return events.find(({ day }) => day >= today) ?? events.at(-1);
}

/**
   Posts by when they take place: the soonest first, then what has passed with
   the latest first. A post without a date is in neither.
 */
export function splitByToday<Post extends { dates: PostEvent[] }>(posts: Post[], today: string) {
  const dated = posts.flatMap((post) => {
    const current = currentEvent(post.dates, today);

    return current ? { post, current, passed: current.day < today } : [];
  });

  return {
    upcoming: dated
      .filter(({ passed }) => !passed)
      .sort((left, right) => compareEvents(left.current, right.current))
      .map(({ post }) => post),
    past: dated
      .filter(({ passed }) => passed)
      .sort((left, right) => compareEvents(right.current, left.current))
      .map(({ post }) => post),
  };
}

const TERMINI = { one: "termin", few: "termina", other: "termina" };

/** "Poslije akšama, Džamija", or "4 termina, do 6. februara" for a course. */
export function whenAndWhere(events: PostEvent[]): string {
  const [first, ...others] = events;

  if (!first) return "";

  const lastDay = others.at(-1)?.day;

  return lastDay
    ? `${countLabel(events.length, TERMINI)}, do ${formatYmdDayMonthGenitive(lastDay)}`
    : sentenceStart([eventTimeLabel(first.time), first.location].filter(Boolean).join(", "));
}

/** The next event in full and how many more there are, for a shared link and search results. */
export function eventsSummary(events: PostEvent[]): string | null {
  const next = currentEvent(events, getTodayYmd());

  if (!next) return null;

  const more = events.length - 1;
  const line = sentenceStart(eventLine(next));

  return more > 0 ? `${line} i još ${countLabel(more, TERMINI)}` : line;
}

export function sentenceStart(text: string): string {
  return text.charAt(0).toLocaleUpperCase("bs-BA") + text.slice(1);
}

/** Orders events within one day; events without a stated time come first. */
export function eventDayPosition(time: EventTime): number {
  switch (time.kind) {
    case "clock": {
      return time.start;
    }
    case "prayer": {
      return PRAYERS[time.prayer].position;
    }
    case "unstated": {
      return -1;
    }
  }
}

export function compareEvents(left: PostEvent, right: PostEvent): number {
  return (
    left.day.localeCompare(right.day) ||
    eventDayPosition(left.time) - eventDayPosition(right.time) ||
    left.id.localeCompare(right.id)
  );
}
