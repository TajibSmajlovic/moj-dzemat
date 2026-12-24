import { useState } from "react";
import { useSubmit } from "react-router";

import { FormProvider, getFormProps, useForm, type SubmissionResult } from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { Trash2 } from "lucide-react";

import { CheckboxField } from "#app/components/forms/checkbox-field";
import { InputField } from "#app/components/forms/input-field";
import { PanelForm } from "#app/components/forms/panel-form";
import { useOwnField } from "#app/components/forms/use-own-field";
import { Button } from "#app/components/ui/button";
import { ConfirmAction } from "#app/components/ui/confirm-action";
import { SignupListDecision } from "#app/features/posts/admin/components/signup-list-decision";
import type { AdminSignup } from "#app/features/posts/admin/signup-admin.server";
import { SignupAdminIntents } from "#app/features/posts/admin/signup-intents";
import { signupVersion } from "#app/features/posts/admin/signup-version";
import {
  ListedAsField,
  type SignupFields,
} from "#app/features/posts/signups/components/listed-as-field";
import { peopleLabel } from "#app/features/posts/signups/signup";
import {
  SIGNUP_NAME_MAX,
  SignupSchema,
  toSignupInput,
} from "#app/features/posts/signups/signup-schema";
import { IntentInput } from "#app/lib/intent";

type SignupEditorFormProps = {
  namesPublic: boolean;
  createId: string;
  /** `null` while someone new is entered. */
  signup: AdminSignup | null;
  /** When the page was read, so nobody approves a name they have not seen. */
  seenAt: number;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
  onCancel: VoidFunction;
};

/** Render with `key={signupVersion(…)}`, so a newer name or number starts a fresh form. */
export function SignupEditorForm({
  namesPublic,
  createId,
  signup,
  seenAt,
  lastResult,
  submitting,
  onCancel,
}: SignupEditorFormProps) {
  const [form, fields] = useForm({
    id: `signup-editor-${signup?.id ?? "new"}`,
    lastResult,
    defaultValue: signup ? toSignupInput(signup) : { people: "1" },
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: SignupSchema });
    },
  });

  return (
    <PanelForm
      {...getFormProps(form)}
      submitting={submitting}
      onCancel={onCancel}
      refusal={form.errors?.[0]}
      removal={signup ? <DeleteSignupButton signup={signup} /> : null}
    >
      <FormProvider context={form.context}>
        <IntentInput intent={SignupAdminIntents.Save} />
        {signup ? (
          <>
            <input type="hidden" name="id" value={signup.id} />
            <input type="hidden" name="basedOn" value={signupVersion(signup)} />
          </>
        ) : (
          <input type="hidden" name="createId" value={createId} />
        )}

        <InputField
          label="Ime i prezime"
          field={fields.name}
          type="text"
          maxLength={SIGNUP_NAME_MAX}
        />
        <InputField
          label="Broj osoba"
          field={fields.people}
          type="text"
          inputMode="numeric"
          maxLength={3}
          hint="Zajedno s djecom."
        />
        {namesPublic ? (
          signup && !signup.enteredByEditor ? (
            <SignupListDecision signup={signup} seenAt={seenAt} />
          ) : (
            <EnteredListField fields={fields} />
          )
        ) : null}
      </FormProvider>
    </PanelForm>
  );
}

/** Someone an editor entered has nobody else to choose how the public list names them. */
function EnteredListField({ fields }: { fields: SignupFields }) {
  const field = useOwnField(fields.onPublicList);
  const [listed, setListed] = useState(field.initialValue === "on");

  return (
    <CheckboxField
      id={field.id}
      name={field.name}
      label="Stavi na javni spisak"
      description="Samo ako je osoba na to pristala. Spisak svi vide."
      errors={field.errors}
      checked={listed}
      onCheckedChange={(checked) => setListed(checked === true)}
    >
      {listed ? <ListedAsField fields={fields} /> : null}
    </CheckboxField>
  );
}

function DeleteSignupButton({ signup: { id, name, people } }: { signup: AdminSignup }) {
  const submit = useSubmit();

  return (
    <ConfirmAction
      title="Obrisati prijavu?"
      description={
        <>
          Prijava <strong className="text-foreground">{name}</strong> ({peopleLabel(people)}) bit će
          trajno obrisana.
        </>
      }
      confirmLabel="Obriši prijavu"
      onConfirm={() => void submit({ intent: SignupAdminIntents.Delete, id }, { method: "post" })}
    >
      <Button type="button" variant="remove" className="mr-auto min-h-11">
        <Trash2 aria-hidden="true" />
        Obriši
      </Button>
    </ConfirmAction>
  );
}
