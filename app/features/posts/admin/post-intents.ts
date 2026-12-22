import type { IntentOf } from "#app/lib/intent";

export const PostAdminIntents = {
  Create: "create",
  Update: "update",
  Delete: "delete",
  Publish: "publish",
  Hide: "hide",
  Feature: "feature",
  Unfeature: "unfeature",
  Pin: "pin",
  Unpin: "unpin",
  DeleteImage: "delete-image",
} as const;

export type PostAdminIntent = IntentOf<typeof PostAdminIntents>;
