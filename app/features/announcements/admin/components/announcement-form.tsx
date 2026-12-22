import { useState } from "react";

import { getFormProps, getInputProps, useForm, type SubmissionResult } from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { BellRing } from "lucide-react";

import { CheckboxField } from "#app/components/forms/checkbox-field";
import { EditorForm } from "#app/components/forms/editor-form";
import { Field } from "#app/components/forms/field";
import { FormActions } from "#app/components/forms/form-actions";
import { Alert, AlertDescription } from "#app/components/ui/alert";
import { Button } from "#app/components/ui/button";
import { AnnouncementIntents } from "#app/features/announcements/admin/announcement-intents";
import type { AnnouncementRow } from "#app/features/announcements/admin/components/announcement-list";
import {
  announcementAlertText,
  AnnouncementFormSchema,
} from "#app/features/announcements/announcement-schema";
import { IntentInput } from "#app/lib/intent";

type Props = {
  activate?: boolean;
  createId: string;
  pushEnabled: boolean;
  announcement: AnnouncementRow | null;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
  onCancel: VoidFunction;
};

export function AnnouncementForm({
  activate,
  createId,
  pushEnabled,
  announcement,
  lastResult,
  submitting,
  onCancel,
}: Props) {
  const [active, setActive] = useState(activate === true || announcement?.isActive === true);
  const [message, setMessage] = useState(announcement?.message ?? "");
  const [form, fields] = useForm({
    id: announcement ? `announcement-${announcement.id}` : "announcement-new",
    lastResult,
    defaultValue: announcement ? { message: announcement.message } : undefined,
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: AnnouncementFormSchema });
    },
  });

  return (
    <EditorForm method="post" {...getFormProps(form)} className="flex min-h-0 flex-1 flex-col">
      {announcement ? (
        <input type="hidden" name="version" value={announcement.updatedAt.toISOString()} />
      ) : (
        <input type="hidden" name="createId" value={createId} />
      )}
      <IntentInput
        intent={announcement ? AnnouncementIntents.Update : AnnouncementIntents.Create}
      />
      {announcement ? <input type="hidden" name="id" value={announcement.id} /> : null}

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {form.errors?.length ? (
          <Alert variant="destructive">
            <AlertDescription>{form.errors[0]}</AlertDescription>
          </Alert>
        ) : null}

        <Field
          label="Poruka"
          errors={fields.message.errors}
          inputProps={{
            ...getInputProps(fields.message, { type: "text" }),
            maxLength: 500,
            onChange: (event) => setMessage(event.currentTarget.value),
            placeholder: "Kratka poruka za posjetioce…",
          }}
        />

        <CheckboxField
          id="announcement-isActive"
          name="isActive"
          label="Aktivna"
          description="Samo jedna poruka može biti aktivna. Aktiviranjem ove poruke automatski se deaktiviraju sve ostale."
          checked={active}
          onCheckedChange={(value) => setActive(value === true)}
        />

        <AnnouncementAlertOption
          announcement={announcement}
          pushEnabled={pushEnabled}
          activating={active && !announcement?.isActive}
          message={message}
          errors={fields.notify.errors}
        />
      </div>
      <FormActions sticky>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Odustani
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? "Spremanje…" : announcement ? "Spremi izmjene" : "Sačuvaj"}
        </Button>
      </FormActions>
    </EditorForm>
  );
}

function AnnouncementAlertOption({
  announcement,
  pushEnabled,
  activating,
  message,
  errors,
}: {
  announcement: AnnouncementRow | null;
  pushEnabled: boolean;
  activating: boolean;
  message: string;
  errors: string[] | undefined;
}) {
  if (announcement?.notified) {
    return (
      <p className="text-muted-foreground flex items-center gap-2 text-sm">
        <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />
        Obavijest je već zatražena za ovu poruku.
      </p>
    );
  }

  // Subscribers hear about a banner once, when it goes live.
  if (!pushEnabled || !activating) {
    return null;
  }

  const preview = announcementAlertText(message);

  return (
    <CheckboxField
      id="announcement-notify"
      name="notify"
      label="Pošalji obavijest pretplatnicima"
      description="Šalje se samo jednom. Provjerite da li je ista vijest već poslana uz objavu."
      errors={errors}
    >
      {preview ? (
        <p className="bg-muted/60 rounded-lg px-3 py-2 text-sm wrap-anywhere">{preview}</p>
      ) : null}
    </CheckboxField>
  );
}
