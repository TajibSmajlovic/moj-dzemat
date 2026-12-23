import type { IntentOf } from "#app/lib/intent";

export const AnnouncementIntents = {
  Create: "create",
  Update: "update",
  Activate: "activate",
  Deactivate: "deactivate",
  Delete: "delete",
} as const;

export type AnnouncementIntent = IntentOf<typeof AnnouncementIntents>;
