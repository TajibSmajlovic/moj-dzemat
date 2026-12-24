import { useEffect, useEffectEvent, useRef, useState } from "react";

import type { FieldMetadata, FormMetadata } from "@conform-to/react";
import { Users } from "lucide-react";
import { Switch } from "radix-ui";

import { useOwnField } from "#app/components/forms/use-own-field";
import { SignupSettingsFields } from "#app/features/posts/admin/components/signup-settings-fields";
import { typedDays } from "#app/features/posts/admin/post-event-form";
import type { PostFormInput } from "#app/features/posts/post-schema";
import { defaultLastDay } from "#app/features/posts/signups/signup";
import { getTodayYmd } from "#app/lib/date";

type NewEventSignupsProps = {
  form: FormMetadata<PostFormInput>;
  field: FieldMetadata<PostFormInput["signups"], PostFormInput>;
  events: FieldMetadata<PostFormInput["events"], PostFormInput>;
};

/** Sign-ups for an event that is being created. Later its own page changes them. */
export function NewEventSignups({ form, field, events }: NewEventSignupsProps) {
  const fields = useOwnField(field).getFieldset();
  const enabledField = useOwnField(fields.enabled);
  // Conform reads a switch only with the next change of another field.
  const [enabled, setEnabled] = useState(enabledField.initialValue === "on");
  const days = typedDays(useOwnField(events).getFieldList());

  useSuggestedLastDay({
    form,
    field: fields.lastDay,
    suggested: enabled && days ? defaultLastDay(days, getTodayYmd()) : null,
  });

  return (
    <section
      aria-label="Prijave"
      className="bg-muted/40 min-w-0 space-y-4 rounded-xl border p-3.5 sm:p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor={enabledField.id}
          className="font-display flex min-h-11 flex-1 cursor-pointer items-center gap-2 text-base font-semibold"
        >
          <Users className="text-primary size-5 shrink-0" aria-hidden="true" />
          Primaj prijave
        </label>
        <Switch.Root
          id={enabledField.id}
          name={enabledField.name}
          value="on"
          checked={enabled}
          onCheckedChange={setEnabled}
          className="bg-input data-[state=checked]:bg-primary focus-visible:ring-ring inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none"
        >
          <Switch.Thumb className="bg-background block size-6 rounded-full shadow-sm transition-transform data-[state=checked]:translate-x-5 motion-reduce:transition-none" />
        </Switch.Root>
      </div>
      {enabledField.errors?.length ? (
        <p className="text-destructive text-sm">{enabledField.errors[0]}</p>
      ) : null}

      {enabled ? (
        <>
          <SignupSettingsFields fields={fields} endsOn={days?.endsOn} />
          <p className="text-muted-foreground text-xs">
            Poslije ovo mijenjate na stranici događaja.
          </p>
        </>
      ) : (
        <p className="text-muted-foreground text-sm">
          Uključite ako želite znati koliko ljudi dolazi. Prijavljuju se imenom i brojem osoba.
        </p>
      )}
    </section>
  );
}

/** Follows the date of the event until the editor chooses another last day. */
function useSuggestedLastDay({
  form,
  field: formField,
  suggested,
}: {
  form: FormMetadata<PostFormInput>;
  field: FieldMetadata<string | undefined, PostFormInput>;
  suggested: string | null;
}) {
  const field = useOwnField(formField);
  const lastSuggestedRef = useRef<string | null>(null);

  const suggest = useEffectEvent((value: string) => {
    const current = field.value ?? "";

    if (current !== "" && current !== lastSuggestedRef.current) return;

    form.update({ name: field.name, value, validated: false });
    lastSuggestedRef.current = value;
  });

  useEffect(() => {
    if (suggested) suggest(suggested);
  }, [suggested]);
}
