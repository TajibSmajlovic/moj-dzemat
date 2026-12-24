import type { FieldMetadata } from "@conform-to/react";

import { eventDays, type EventDays } from "#app/features/posts/post-event";
import type { AdminPostEvent } from "#app/features/posts/post-events.server";
import type { PostFormInput } from "#app/features/posts/post-schema";
import { addDaysToYmd, clockLabel, isValidYmd } from "#app/lib/date";
import { DZEMAT_LOCATION } from "#app/lib/maps";

/** One row as the browser's form fields hold it, before the schema reads it. */
type EventFormValue = Record<"day" | "time", string> &
  Partial<Record<"id" | "start" | "end" | "location", string>> &
  Pick<AdminPostEvent, "reminder">;

export const FIRST_EVENT: EventFormValue = {
  day: "",
  time: "clock",
  location: DZEMAT_LOCATION?.address ?? "",
  reminder: "none",
};

export function toEventFormValue({
  id,
  day,
  time,
  location,
  reminder,
}: AdminPostEvent): EventFormValue {
  return {
    id,
    day,
    time: time.kind === "prayer" ? time.prayer : time.kind,
    start: time.kind === "clock" ? clockLabel(time.start) : undefined,
    end: time.kind === "clock" && time.end !== null ? clockLabel(time.end) : undefined,
    location: location ?? undefined,
    reminder,
  };
}

export type EventRowField = ReturnType<
  FieldMetadata<PostFormInput["events"], PostFormInput>["getFieldList"]
>[number];
type EventRowFields = ReturnType<EventRowField["getFieldset"]>;

/** Another day of the same event: everything stays, the day moves by one, one reminder is enough. */
export function dayAfter({ day, time, start, end, location }: EventRowFields): EventFormValue {
  return {
    day: addDaysToYmd(day.value ?? "", 1),
    time: time.value ?? "clock",
    start: start.value,
    end: end.value,
    location: location.value,
    reminder: "none",
  };
}

/** The days entered so far. Typing 2027 passes through 0202, which is not a day of the event yet. */
export function typedDays(rows: EventRowField[]): EventDays | null {
  return eventDays(
    rows
      .map((row) => ({ day: row.getFieldset().day.value ?? "" }))
      .filter(({ day }) => isValidYmd(day) && day >= "1000"),
  );
}
