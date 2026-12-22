import type { ComponentProps } from "react";
import { useSubmit } from "react-router";

import {
  getFormProps,
  getInputProps,
  getTextareaProps,
  useForm,
  type SubmissionResult,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { Trash2 } from "lucide-react";

import { Field } from "#app/components/forms/field";
import { TextareaField } from "#app/components/forms/textarea-field";
import { Button } from "#app/components/ui/button";
import { ConfirmAction } from "#app/components/ui/confirm-action";
import {
  ContactPanelForm,
  ShowOnContactPage,
} from "#app/features/contact/admin/components/contact-panel-form";
import type { AdminContact } from "#app/features/contact/admin/contact-admin.server";
import { ContactIntents } from "#app/features/contact/admin/contact-intents";
import type { ContactRecord } from "#app/features/contact/contact";
import {
  contactSchema,
  EMAIL_MAX,
  NAME_MAX,
  NOTE_MAX,
  ROLE_MAX,
  type ContactInput,
  type ContactValues,
} from "#app/features/contact/contact-schema";
import { PHONE_MAX } from "#app/lib/form-schema";
import { IntentInput } from "#app/lib/intent";

type ContactFormProps = Pick<
  ComponentProps<typeof ContactPanelForm>,
  "Form" | "action" | "submitting" | "onCancel" | "removal"
> & {
  /** Missing while a new contact is added. */
  contact?: ContactRecord;
  /** What a new contact starts with. */
  initial?: ContactInput;
  intent: typeof ContactIntents.SaveContact | typeof ContactIntents.SaveFromGuide;
  phoneRequired: boolean;
  /** When only the number is missing. */
  startWithPhone?: boolean;
  lastResult: SubmissionResult<string[]> | null;
};

export function ContactForm({
  contact,
  initial,
  intent,
  phoneRequired,
  startWithPhone = false,
  lastResult,
  ...panel
}: ContactFormProps) {
  const [form, fields] = useForm<ContactInput, ContactValues>({
    id: `contact-${contact?.id ?? "new"}`,
    lastResult,
    defaultValue: contact ? savedValues(contact) : initial,
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: contactSchema({ phoneRequired }) });
    },
  });

  return (
    <ContactPanelForm {...panel} {...getFormProps(form)}>
      <IntentInput intent={intent} />
      {contact ? <input type="hidden" name="id" value={contact.id} /> : null}

      <Field
        label="Ko je to"
        errors={fields.role.errors}
        inputProps={{
          ...getInputProps(fields.role, { type: "text" }),
          maxLength: ROLE_MAX,
          placeholder: "npr. Imam, Odbor džemata, Medžlis",
          autoComplete: "off",
        }}
      />
      <Field
        label="Ime i prezime (nije obavezno)"
        errors={fields.name.errors}
        inputProps={{
          ...getInputProps(fields.name, { type: "text" }),
          maxLength: NAME_MAX,
          autoComplete: "off",
        }}
      />
      <Field
        label={phoneRequired ? "Telefon" : "Telefon (nije obavezno)"}
        hint="Prije nego što ga sačuvate, pitajte tu osobu da li pristaje da joj broj bude javan."
        errors={fields.phone.errors}
        inputProps={{
          ...getInputProps(fields.phone, { type: "tel" }),
          maxLength: PHONE_MAX,
          placeholder: "+387 …",
          autoComplete: "off",
          autoFocus: startWithPhone,
        }}
      />
      <Field
        label="E-mail (nije obavezno)"
        errors={fields.email.errors}
        inputProps={{
          ...getInputProps(fields.email, { type: "email" }),
          maxLength: EMAIL_MAX,
          autoComplete: "off",
        }}
      />
      <TextareaField
        label="Napomena (nije obavezno)"
        hint="Vidi se samo na stranici Kontakt, npr. članovi odbora."
        errors={fields.note.errors}
        textareaProps={{ ...getTextareaProps(fields.note), maxLength: NOTE_MAX, rows: 4 }}
      />
      <ShowOnContactPage field={fields.onContactPage} />
    </ContactPanelForm>
  );
}

function savedValues({ role, name, phone, email, note, onContactPage }: ContactRecord) {
  return {
    role,
    name: name ?? "",
    phone: phone ?? "",
    email: email ?? "",
    note: note ?? "",
    onContactPage: onContactPage ? ("on" as const) : undefined,
  };
}

export function DeleteContactButton({ contact }: { contact: AdminContact }) {
  const submit = useSubmit();
  const { id, role, guides } = contact;

  return (
    <ConfirmAction
      title="Obrisati kontakt?"
      description={
        <>
          Kontakt <strong className="text-foreground">"{role}"</strong> bit će trajno uklonjen.
          {guides.length > 0
            ? ` Posjetioci ga više neće moći nazvati iz uputa: ${guides.map(({ title }) => title).join(", ")}.`
            : null}
        </>
      }
      confirmLabel="Obriši kontakt"
      onConfirm={() =>
        void submit({ intent: ContactIntents.DeleteContact, id }, { method: "post" })
      }
    >
      <Button type="button" variant="remove" className="mr-auto min-h-11">
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        Obriši
      </Button>
    </ConfirmAction>
  );
}
