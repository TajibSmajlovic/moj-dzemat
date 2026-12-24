import { z } from "zod";

import type { SignupSettings } from "#app/features/posts/signups/signup";
import { headCount } from "#app/features/posts/signups/signup-schema";
import { isValidYmd } from "#app/lib/date";
import { checkbox } from "#app/lib/form-schema";

const CAPACITY_MAX = 5000;

const lastDay = z
  .string({ error: "Upišite do kada traju prijave." })
  .refine(isValidYmd, "Upišite do kada traju prijave.");

const capacity = headCount
  .refine((count) => count <= CAPACITY_MAX, `Najviše ${CAPACITY_MAX} mjesta.`)
  .optional()
  .transform((count) => count ?? null);

/** What an editor chooses about the sign-ups on the event page. */
export const SignupSettingsSchema = z.object({ lastDay, capacity, namesPublic: checkbox });

export type SignupSettingsInput = z.input<typeof SignupSettingsSchema>;

/** The same choice in the form for a new event, where sign-ups are optional. */
export const NewSignupsSchema = z
  .object({
    enabled: checkbox,
    // Read only while sign-ups are on, so a hidden field never blocks saving.
    lastDay: z.string().optional(),
    capacity: z.string().optional(),
    namesPublic: z.literal("on").optional(),
  })
  .transform(({ enabled, ...submitted }, context): SignupSettings | null => {
    if (!enabled) return null;

    const settings = SignupSettingsSchema.safeParse(submitted);

    if (settings.success) return settings.data;

    for (const issue of settings.error.issues) {
      context.addIssue({ code: "custom", path: issue.path, message: issue.message });
    }

    return z.NEVER;
  });
