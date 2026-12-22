import { z } from "zod";

import type { PrayerTimes } from "#app/features/prayer-times/prayer-times";
import { clockMinute, optionalDay } from "#app/lib/form-schema";

const optionalClock = clockMinute.optional().transform((minute) => minute ?? null);

/** Fields that mean nothing without each other, with what to say about a missing one. */
const TOGETHER: { field: keyof PrayerTimes; message: string }[][] = [
  [
    { field: "dzumaWinterMinute", message: "Unesite i zimsko vrijeme džume." },
    { field: "dzumaSummerMinute", message: "Unesite i ljetno vrijeme džume." },
  ],
  [
    { field: "teravijaMinute", message: "Unesite vrijeme teravije." },
    { field: "teravijaFrom", message: "Unesite dan prve teravije." },
    { field: "teravijaUntil", message: "Unesite dan zadnje teravije." },
  ],
  [
    { field: "bajramMinute", message: "Unesite vrijeme bajram-namaza." },
    { field: "bajramOn", message: "Unesite dan bajram-namaza." },
  ],
];

export const PrayerTimesSchema = z
  .object({
    sabahMinute: optionalClock,
    dzumaWinterMinute: optionalClock,
    dzumaSummerMinute: optionalClock,
    teravijaMinute: optionalClock,
    teravijaFrom: optionalDay,
    teravijaUntil: optionalDay,
    bajramMinute: optionalClock,
    bajramOn: optionalDay,
  })
  .superRefine((times, context) => {
    for (const group of TOGETHER) {
      const missing = group.filter(({ field }) => times[field] === null);

      if (missing.length === group.length) continue;

      for (const { field, message } of missing) {
        context.addIssue({ code: "custom", path: [field], message });
      }
    }

    if (times.teravijaFrom && times.teravijaUntil && times.teravijaUntil < times.teravijaFrom) {
      context.addIssue({
        code: "custom",
        path: ["teravijaUntil"],
        message: "Zadnja teravija ne može biti prije prve.",
      });
    }
  }) satisfies z.ZodType<PrayerTimes>;
