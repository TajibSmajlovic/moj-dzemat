import { z } from "zod";

import { requiredString } from "#app/lib/form-schema";

export const AnnouncementFormSchema = z.object({
  notify: z.literal("on").optional(),
  message: requiredString("Poruka je obavezna.")
    .min(3, "Poruka mora imati najmanje 3 znaka.")
    .max(500, "Poruka može imati najviše 500 znakova."),
  // Checkbox inputs submit `"on"` when checked and are absent otherwise.
  // Reject other present values so malformed submissions do not look like
  // legitimate unchecked browser fields.
  isActive: z
    .literal("on")
    .optional()
    .transform((value) => value === "on"),
});

// Web Push bodies stay short so every platform shows the whole alert.
const ALERT_TEXT_MAX = 240;

/** The subscriber alert text for a banner message, cut to fit a notification. */
export function announcementAlertText(message: string): string {
  const text = message.trim();

  return text.length > ALERT_TEXT_MAX ? text.slice(0, ALERT_TEXT_MAX - 1) + "…" : text;
}
