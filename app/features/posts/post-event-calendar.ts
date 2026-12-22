import { eventTimeLabel, type EventTime, type PostEvent } from "#app/features/posts/post-event";
import { postEventFileHref, postNotificationResolverHref } from "#app/features/posts/post-routes";
import {
  googleCalendarHref,
  type CalendarEntry,
  type CalendarLinks,
} from "#app/lib/calendar-entry";
import { siteInstant } from "#app/lib/date";
import { absoluteUrl } from "#app/lib/url";

type EventInPost = {
  event: PostEvent;
  post: { id: string; title: string; updatedAt: Date };
  siteUrl: string;
};

/**
   Without a clock time the entry covers the whole day. Its title then carries
   the prayer, because that is what a phone calendar shows.
 */
export function eventCalendarEntry({ event, post, siteUrl }: EventInPost): CalendarEntry {
  // Resolved by id, so the link survives a changed post address.
  const url = absoluteUrl(siteUrl, postNotificationResolverHref(post.id));

  return {
    uid: `${event.id}@${new URL(siteUrl).host}`,
    title:
      event.time.kind === "prayer" ? `${post.title} (${eventTimeLabel(event.time)})` : post.title,
    notes: `Provjerite objavu, termin se može promijeniti: ${url}`,
    url,
    location: event.location,
    updatedAt: post.updatedAt,
    when: calendarTime(event.day, event.time),
  };
}

function calendarTime(day: string, time: EventTime): CalendarEntry["when"] {
  if (time.kind !== "clock") return { kind: "day", day };

  return {
    kind: "clock",
    start: siteInstant(day, time.start),
    end: time.end === null ? null : siteInstant(day, time.end),
  };
}

export function eventCalendarLinks(input: EventInPost): CalendarLinks {
  return {
    google: googleCalendarHref(eventCalendarEntry(input)),
    file: postEventFileHref(input.event.id),
  };
}
