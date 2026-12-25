import type { FieldMetadata } from "@conform-to/react";

import { CheckboxField } from "#app/components/forms/checkbox-field";
import { InputField } from "#app/components/forms/input-field";
import { useOwnField } from "#app/components/forms/use-own-field";
import type { SignupSettingsInput } from "#app/features/posts/signups/signup-settings-schema";
import { formatYmdWithWeekday } from "#app/lib/date";

type SignupSettingsFieldsProps = {
  fields: Record<keyof SignupSettingsInput, FieldMetadata<string | undefined>>;
  /** The last day of the event, as far as it is known. */
  endsOn: string | undefined;
  /** What turning the list on does to those who already signed up. */
  publicListNote?: string;
};

/** The rules of the sign-ups, in the form for a new event and on the event page. */
export function SignupSettingsFields({
  fields,
  endsOn,
  publicListNote,
}: SignupSettingsFieldsProps) {
  const lastDay = useOwnField(fields.lastDay);
  const namesPublic = useOwnField(fields.namesPublic);

  return (
    <div className="@container space-y-5">
      <div className="grid items-start gap-5 @md:grid-cols-2">
        <InputField
          label="Prijave traju do"
          field={fields.lastDay}
          type="date"
          max={endsOn}
          hint={formatYmdWithWeekday(lastDay.value ?? "") || "Otvorene su do kraja tog dana."}
        />
        <InputField
          label="Broj mjesta (nije obavezno)"
          field={fields.capacity}
          type="text"
          inputMode="numeric"
          hint="Prazno znači da ima mjesta za sve."
        />
      </div>
      <CheckboxField
        id={namesPublic.id}
        name={namesPublic.name}
        label="Javni spisak imena"
        description={["Na njemu su samo oni koji to žele.", publicListNote]
          .filter(Boolean)
          .join(" ")}
        errors={namesPublic.errors}
        defaultChecked={namesPublic.initialValue === "on"}
      />
    </div>
  );
}
