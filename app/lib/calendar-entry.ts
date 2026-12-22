import { dateToYmd, ymdToUtcDate } from "#app/lib/date";
import { invariant } from "#app/lib/invariant";
import { DAY_MS } from "#app/lib/time";

/**
   One event a visitor can save to their own calendar, as an iCalendar file
   (RFC 5545) or a Google Calendar link. Both are needed: Google's phone app
   does not open calendar files.
 */
export type CalendarEntry = {
  /** Stays the same when the event changes, so calendars can recognize it. */
  uid: string;
  title: string;
  notes: string;
  url: string;
  location: string | null;
  updatedAt: Date;
  when: { kind: "day"; day: string } | { kind: "clock"; start: Date; end: Date | null };
};

export type CalendarLinks = { google: string; file: string };

export function googleCalendarHref({ title, notes, location, when }: CalendarEntry): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    // Google ignores a link without an end, so an open-ended event ends as it starts.
    dates:
      when.kind === "day"
        ? `${compactDay(when.day)}/${compactDay(dayAfter(when.day))}`
        : `${utcStamp(when.start)}/${utcStamp(when.end ?? when.start)}`,
    details: notes,
  });

  if (location) params.set("location", location);

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
   Clock times are written in UTC, which needs no time zone definition. An
   event without a known end has no DTEND, which RFC 5545 allows.
 */
export function calendarFile(entry: CalendarEntry): string {
  const { when } = entry;
  const time =
    when.kind === "day"
      ? [
          `DTSTART;VALUE=DATE:${compactDay(when.day)}`,
          `DTEND;VALUE=DATE:${compactDay(dayAfter(when.day))}`,
          "TRANSP:TRANSPARENT",
        ]
      : [`DTSTART:${utcStamp(when.start)}`, ...(when.end ? [`DTEND:${utcStamp(when.end)}`] : [])];

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Moj Dzemat//Termini//BS",
    "BEGIN:VEVENT",
    `UID:${entry.uid}`,
    `DTSTAMP:${utcStamp(entry.updatedAt)}`,
    ...time,
    `SUMMARY:${escapeText(entry.title)}`,
    `DESCRIPTION:${escapeText(entry.notes)}`,
    ...(entry.location ? [`LOCATION:${escapeText(entry.location)}`] : []),
    `URL:${entry.url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .map((line) => `${foldLine(line)}\r\n`)
    .join("");
}

function compactDay(ymd: string): string {
  return ymd.replaceAll("-", "");
}

function dayAfter(ymd: string): string {
  const date = ymdToUtcDate(ymd);

  invariant(date, "A calendar entry needs a valid day");

  return dateToYmd(date.getTime() + DAY_MS);
}

/** "2027-01-02T08:00:00.000Z" -> "20270102T080000Z" */
function utcStamp(date: Date): string {
  return `${date.toISOString().slice(0, 19).replaceAll(/[-:]/g, "")}Z`;
}

function escapeText(text: string): string {
  return text
    .replaceAll("\\", String.raw`\\`)
    .replaceAll(";", String.raw`\;`)
    .replaceAll(",", String.raw`\,`)
    .replaceAll(/\r\n|\r|\n/g, String.raw`\n`);
}

const MAX_LINE_OCTETS = 75;

/** Continuation lines start with a space. Splitting by character keeps č, ć, š, ž and đ whole. */
function foldLine(line: string): string {
  const encoder = new TextEncoder();
  let folded = "";
  let octets = 0;

  for (const character of line) {
    const size = encoder.encode(character).length;

    if (octets + size > MAX_LINE_OCTETS) {
      folded += "\r\n ";
      octets = 1;
    }

    folded += character;
    octets += size;
  }

  return folded;
}
