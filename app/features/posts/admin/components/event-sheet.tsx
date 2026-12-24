import { useNavigate, useNavigation, useSearchParams } from "react-router";

import type { SubmissionResult } from "@conform-to/react";

import { EditorSheet } from "#app/components/admin/editor-sheet";
import { SignupEditorForm } from "#app/features/posts/admin/components/signup-editor-form";
import { SignupSettingsForm } from "#app/features/posts/admin/components/signup-settings-form";
import type { AdminEvent } from "#app/features/posts/admin/event-admin.server";
import { SignupAdminIntents } from "#app/features/posts/admin/signup-intents";
import { settingsVersion, signupVersion } from "#app/features/posts/admin/signup-version";
import { eventDays } from "#app/features/posts/post-event";
import { adminEventHref } from "#app/features/posts/post-routes";
import { formatDateTimeLong } from "#app/lib/date";
import { isSubmittingIntent } from "#app/lib/intent";

/** What the address opens beside the page: one sign-up, a new one, or the rules. */
const SHEET_PARAM = { edit: "edit", new: "new", settings: "postavke" } as const;

export function eventSheetHref(
  eventId: string,
  sheet: keyof typeof SHEET_PARAM,
  value = "1",
): string {
  const params = new URLSearchParams({ [SHEET_PARAM[sheet]]: value });

  return `${adminEventHref(eventId)}?${params.toString()}`;
}

type EventSheetProps = {
  event: AdminEvent;
  createId: string;
  /** When the page was read. */
  seenAt: number;
  lastResult: SubmissionResult<string[]> | null;
};

/** The form the address asks for. It closes when what it is about no longer exists. */
export function EventSheet({ event, createId, seenAt, lastResult }: EventSheetProps) {
  const [searchParams] = useSearchParams();
  const navigation = useNavigation();
  const navigate = useNavigate();
  const close = () => void navigate(adminEventHref(event.id), { preventScrollReset: true });
  const { signups } = event;
  const days = eventDays(event.dates);
  const editId = searchParams.get(SHEET_PARAM.edit);
  const signup = signups?.entries.find(({ id }) => id === editId) ?? null;

  if (days && searchParams.has(SHEET_PARAM.settings)) {
    return (
      <EditorSheet
        open
        onClose={close}
        title={signups ? "Postavke prijava" : "Uključi prijave"}
        description="Ljudi se prijavljuju imenom i brojem osoba, bez računa."
      >
        <SignupSettingsForm
          key={settingsVersion(signups?.settings)}
          days={days}
          signups={signups}
          lastResult={lastResult}
          submitting={isSubmittingIntent(navigation, SignupAdminIntents.Settings)}
          onCancel={close}
        />
      </EditorSheet>
    );
  }

  return (
    <EditorSheet
      open={signups !== null && (signup !== null || searchParams.has(SHEET_PARAM.new))}
      onClose={close}
      title={signup ? "Uredi prijavu" : "Dodaj prijavu"}
      description={
        signup
          ? `${signup.enteredByEditor ? "Upisao urednik" : "Prijava stigla"} ${formatDateTimeLong(signup.createdAt)}`
          : "Za nekoga ko je usmeno javio da dolazi. Možete ga upisati i kad su prijave zatvorene."
      }
    >
      {signups ? (
        <SignupEditorForm
          key={signup ? signup.id + signupVersion(signup) : "new"}
          namesPublic={signups.settings.namesPublic}
          createId={createId}
          signup={signup}
          seenAt={seenAt}
          lastResult={lastResult}
          submitting={isSubmittingIntent(navigation, SignupAdminIntents.Save)}
          onCancel={close}
        />
      ) : null}
    </EditorSheet>
  );
}
