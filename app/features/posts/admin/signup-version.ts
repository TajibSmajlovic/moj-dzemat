import type { AdminSignup } from "#app/features/posts/admin/signup-admin.server";
import type { SignupSettings } from "#app/features/posts/signups/signup";

/**
   The saved values an open form started from. The form sends them back, so an
   older form cannot undo what someone else changed after it was opened.
 */
export function signupVersion({
  name,
  people,
  nameDisplay,
  enteredByEditor,
}: Pick<AdminSignup, "name" | "people" | "nameDisplay" | "enteredByEditor">): string {
  // Whoever signed up chooses how the list names them, so the form does not change that.
  return JSON.stringify([name, people, enteredByEditor ? nameDisplay : null]);
}

/** Empty while the event takes no sign-ups. */
export function settingsVersion(settings: SignupSettings | null | undefined): string {
  return settings
    ? JSON.stringify([settings.lastDay, settings.capacity, settings.namesPublic])
    : "";
}
