import { z } from "zod";

import { EVENT_PRAYERS, type EventTime } from "#app/features/posts/post-event";
import { isValidYmd } from "#app/lib/date";
import { optionalText, requiredString } from "#app/lib/form-schema";
import { ReminderTimingSchema } from "#app/lib/reminder";

export const MAX_EVENT_LOCATION_LENGTH = 160;

/** The form's single "Vrijeme" choice: a clock time, a prayer, or neither. */
const EVENT_TIME_CHOICES = ["clock", ...EVENT_PRAYERS, "unstated"] as const;

const CLOCK_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const clockMinute = z
  .string()
  .regex(CLOCK_RE, "Unesite ispravno vrijeme (format: SS:MM).")
  .transform((value) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3)))
  .optional();

/**
   One event row of the post form. The clock fields count only while the
   editor has chosen a clock time, so a value left in a hidden field never
   contradicts the choice.
 */
export const PostEventSchema = z
  .object({
    id: z.string().optional(),
    day: requiredString("Datum je obavezan.").refine(
      isValidYmd,
      "Unesite ispravan datum (format: GGGG-MM-DD).",
    ),
    time: z.enum(EVENT_TIME_CHOICES, { error: "Odaberite vrijeme." }),
    start: clockMinute,
    end: clockMinute,
    location: optionalText(
      MAX_EVENT_LOCATION_LENGTH,
      `Mjesto može imati najviše ${MAX_EVENT_LOCATION_LENGTH} znakova.`,
    ),
    // Absent when the form shows no reminder controls; the stored choice then stays.
    reminder: ReminderTimingSchema.optional(),
  })
  .transform(({ id, day, time, start, end, location, reminder }, context) => ({
    id: id ?? null,
    day,
    time: eventTime({ time, start, end }, context),
    location,
    reminder: reminder ?? null,
  }));

export type SubmittedPostEvent = z.output<typeof PostEventSchema>;

function eventTime(
  { time, start, end }: { time: (typeof EVENT_TIME_CHOICES)[number]; start?: number; end?: number },
  context: z.RefinementCtx,
): EventTime {
  if (time === "unstated") return { kind: "unstated" };
  if (time !== "clock") return { kind: "prayer", prayer: time };

  if (start === undefined) {
    context.addIssue({ code: "custom", path: ["start"], message: "Unesite vrijeme početka." });

    return z.NEVER;
  }

  if (end !== undefined && end <= start) {
    context.addIssue({
      code: "custom",
      path: ["end"],
      message: "Kraj mora biti poslije početka. Ako događaj traje iza ponoći, ostavite prazno.",
    });

    return z.NEVER;
  }

  return { kind: "clock", start, end: end ?? null };
}
