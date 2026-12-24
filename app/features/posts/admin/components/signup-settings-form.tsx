import { useSubmit } from "react-router";

import { FormProvider, getFormProps, useForm, type SubmissionResult } from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";

import { PanelForm } from "#app/components/forms/panel-form";
import { Button } from "#app/components/ui/button";
import { SignupSettingsFields } from "#app/features/posts/admin/components/signup-settings-fields";
import type { AdminEventSignups } from "#app/features/posts/admin/event-admin.server";
import { SignupAdminIntents } from "#app/features/posts/admin/signup-intents";
import { settingsVersion } from "#app/features/posts/admin/signup-version";
import type { EventDays } from "#app/features/posts/post-event";
import { defaultLastDay, type SignupSettings } from "#app/features/posts/signups/signup";
import {
  SignupSettingsSchema,
  type SignupSettingsInput,
} from "#app/features/posts/signups/signup-settings-schema";
import { getTodayYmd } from "#app/lib/date";
import { IntentInput } from "#app/lib/intent";

type SignupSettingsFormProps = {
  days: EventDays;
  /** `null` while the sign-ups are off. */
  signups: AdminEventSignups | null;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
  onCancel: VoidFunction;
};

/**
   Turns the sign-ups on, changes their rules, or turns them off while nobody has
   signed up. Render with `key={settingsVersion(…)}`, so newer rules start a fresh form.
 */
export function SignupSettingsForm({
  days,
  signups,
  lastResult,
  submitting,
  onCancel,
}: SignupSettingsFormProps) {
  const submit = useSubmit();
  const settings = signups?.settings;
  const [form, fields] = useForm<SignupSettingsInput, SignupSettings>({
    id: "signup-settings",
    lastResult,
    defaultValue: {
      lastDay: settings?.lastDay ?? defaultLastDay(days, getTodayYmd()),
      capacity: settings?.capacity?.toString(),
      namesPublic: settings?.namesPublic ? "on" : undefined,
    },
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: SignupSettingsSchema });
    },
  });
  const signedUp = (signups?.people ?? 0) > 0;

  return (
    <PanelForm
      {...getFormProps(form)}
      submitting={submitting}
      submitLabel={signups ? undefined : "Uključi prijave"}
      onCancel={onCancel}
      refusal={form.errors?.[0]}
      removal={
        signups && !signedUp ? (
          <Button
            type="button"
            variant="remove"
            className="mr-auto min-h-11"
            onClick={() => void submit({ intent: SignupAdminIntents.TurnOff }, { method: "post" })}
          >
            Isključi prijave
          </Button>
        ) : null
      }
    >
      <IntentInput intent={SignupAdminIntents.Settings} />
      <input type="hidden" name="basedOn" value={settingsVersion(settings)} />
      <FormProvider context={form.context}>
        <SignupSettingsFields
          fields={fields}
          endsOn={days.endsOn}
          publicListNote={
            signedUp && !settings?.namesPublic
              ? "Oni koji su se već prijavili nisu na spisku dok to sami ne odaberu."
              : undefined
          }
        />
      </FormProvider>
    </PanelForm>
  );
}
