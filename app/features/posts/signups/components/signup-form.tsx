import { Form, Link, useNavigation } from "react-router";

import {
  FormProvider,
  getFormProps,
  getInputProps,
  useForm,
  type SubmissionResult,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";

import { Field } from "#app/components/forms/field";
import { HoneypotInputs } from "#app/components/forms/honeypot";
import { Button } from "#app/components/ui/button";
import { PeopleField } from "#app/features/posts/signups/components/people-field";
import { PublicListField } from "#app/features/posts/signups/components/public-list-field";
import { SIGNUP_RETENTION_DAYS } from "#app/features/posts/signups/signup";
import { SignupIntents } from "#app/features/posts/signups/signup-intents";
import {
  SIGNUP_NAME_MAX,
  SignupSchema,
  toSignupInput,
} from "#app/features/posts/signups/signup-schema";
import { viewHref, type SignupCard } from "#app/features/posts/signups/signup-view";
import type { HoneypotToken } from "#app/lib/honeypot";
import { IntentInput, isSubmittingIntent } from "#app/lib/intent";

type SignupFormProps = {
  /** The page's own address, so a sent form never keeps an old view in it. */
  action: string;
  lastResult: SubmissionResult<string[]> | null;
  /** The most people this sign-up can have now. */
  most: number;
  /** Whether the event lists names publicly. */
  namesPublic: boolean;
} & (
  | { signup: SignupCard; newSignup?: never }
  | {
      signup?: never;
      newSignup: {
        createId: string;
        honeypot: HoneypotToken;
        /** Someone from this browser is already signed up, so there is a view to go back to. */
        another: boolean;
      };
    }
);

/** Signs up someone new or changes a saved sign-up. */
export function SignupForm({
  action,
  lastResult,
  most,
  namesPublic,
  signup,
  newSignup,
}: SignupFormProps) {
  const navigation = useNavigation();
  const intent = signup ? SignupIntents.Change : SignupIntents.Add;
  const [form, fields] = useForm({
    id: signup ? `signup-${signup.id}` : "signup-new",
    lastResult,
    defaultValue: signup ? toSignupInput(signup) : { people: "1" },
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: SignupSchema });
    },
  });
  const submitting = isSubmittingIntent(navigation, intent);

  return (
    <Form method="post" action={action} {...getFormProps(form)} className="space-y-5">
      <IntentInput intent={intent} />
      {signup ? (
        <input type="hidden" name="id" value={signup.id} />
      ) : (
        <>
          <input type="hidden" name="createId" value={newSignup.createId} />
          <HoneypotInputs token={newSignup.honeypot} />
        </>
      )}

      <FormProvider context={form.context}>
        <div className="@container">
          <div className="grid gap-5 @lg:grid-cols-[minmax(0,1fr)_15rem]">
            <Field
              label="Ime i prezime"
              errors={fields.name.errors}
              inputProps={{
                ...getInputProps(fields.name, { type: "text" }),
                autoComplete: newSignup?.another ? "off" : "name",
                maxLength: SIGNUP_NAME_MAX,
                className: "h-12",
              }}
            />
            <PeopleField form={form} field={fields.people} most={most} />
          </div>
        </div>
        {namesPublic ? <PublicListField fields={fields} /> : null}
      </FormProvider>

      <p className="text-muted-foreground text-xs leading-5 text-pretty">
        {namesPublic
          ? "Puno ime uvijek vidi odbor džemata. "
          : "Vaše ime vidi samo odbor džemata. "}
        Iz aplikacije ga brišemo {SIGNUP_RETENTION_DAYS} dana poslije događaja.
      </p>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="submit" size="lg" className="min-h-12 sm:min-w-48" disabled={submitting}>
          {submitting ? "Slanje…" : signup ? "Sačuvaj izmjene" : "Prijavi dolazak"}
        </Button>
        {signup || newSignup.another ? (
          <Button asChild variant="ghost" size="lg" className="min-h-12">
            <Link to={viewHref({ kind: "overview" })}>Odustani</Link>
          </Button>
        ) : null}
      </div>
    </Form>
  );
}
