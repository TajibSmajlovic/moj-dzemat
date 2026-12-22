import {
  getFormProps,
  getInputProps,
  getTextareaProps,
  useForm,
  type FieldMetadata,
  type SubmissionResult,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";

import { ConfirmCheckbox } from "#app/components/forms/confirm-checkbox";
import { EditorForm } from "#app/components/forms/editor-form";
import { Field } from "#app/components/forms/field";
import { FormActions } from "#app/components/forms/form-actions";
import { TextareaField } from "#app/components/forms/textarea-field";
import { Button } from "#app/components/ui/button";
import { Checkbox } from "#app/components/ui/checkbox";
import { ContactIntents } from "#app/features/contact/admin/contact-intents";
import type { CommunityInfoRecord } from "#app/features/contact/contact";
import {
  ABOUT_TEXT_MAX,
  BANK_BENEFICIARY_MAX,
  BANK_NAME_MAX,
  BANK_NOTE_MAX,
  BOARD_NOTE_MAX,
  changesBankAccount,
  communityInfoSchema,
  EMAIL_MAX,
  NAME_MAX,
  OFFICE_HOURS_MAX,
} from "#app/features/contact/contact-schema";
import { normalizeBankAccount } from "#app/lib/bank-account";
import { dzemat } from "#app/lib/branding";
import { BANK_ACCOUNT_MAX, BANK_SWIFT_MAX, PHONE_MAX } from "#app/lib/form-schema";
import { IntentInput } from "#app/lib/intent";

type Props = {
  info: CommunityInfoRecord;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
};

function VisibilityToggle({
  field,
  sectionTitle,
}: {
  field: FieldMetadata<unknown>;
  sectionTitle: string;
}) {
  return (
    <label
      htmlFor={field.id}
      className="text-muted-foreground flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium"
    >
      <Checkbox
        id={field.id}
        name={field.name}
        value="on"
        defaultChecked={field.initialValue === "on"}
        aria-label={`Prikaži sekciju ${sectionTitle} na javnoj stranici`}
      />
      <span>Prikaži na stranici</span>
    </label>
  );
}

function SectionHeader({
  description,
  title,
  visibilityField,
}: {
  description: string;
  title: string;
  visibilityField: FieldMetadata<unknown>;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h2 className="font-display text-foreground text-lg font-semibold">{title}</h2>
        <p className="text-muted-foreground mt-1 text-sm">{description}</p>
      </div>
      <VisibilityToggle field={visibilityField} sectionTitle={title} />
    </div>
  );
}

export function ContactForm({ info, lastResult, submitting }: Props) {
  const [form, fields] = useContactForm(info, lastResult);

  return (
    <EditorForm method="post" {...getFormProps(form)} className="space-y-8">
      <IntentInput intent={ContactIntents.Save} />

      <AboutFields fields={fields} />

      <ContactFields fields={fields} />

      <ImamFields fields={fields} />

      <BoardFields fields={fields} />

      <BankFields fields={fields} savedAccount={info.bankAccount} />

      <LocationFields fields={fields} />

      <FormActions sticky className="justify-between">
        <p className="text-muted-foreground hidden text-sm sm:block">
          Promjene postaju javne tek kada ih sačuvate.
        </p>
        <Button
          type="submit"
          size="lg"
          disabled={submitting}
          className="w-full sm:w-auto sm:min-w-40"
        >
          {submitting ? "Spremanje…" : "Spremi izmjene"}
        </Button>
      </FormActions>
    </EditorForm>
  );
}

function useContactForm(info: Props["info"], lastResult: Props["lastResult"]) {
  return useForm({
    id: "community-info",
    lastResult,
    defaultValue: {
      showAbout: info.showAbout ? "on" : "",
      showContact: info.showContact ? "on" : "",
      showImam: info.showImam ? "on" : "",
      showBoard: info.showBoard ? "on" : "",
      showBank: info.showBank ? "on" : "",
      showLocation: info.showLocation ? "on" : "",
      aboutText: info.aboutText ?? "",
      imamName: info.imamName ?? "",
      imamPhone: info.imamPhone ?? "",
      imamEmail: info.imamEmail ?? "",
      contactPhone: info.contactPhone ?? "",
      contactEmail: info.contactEmail ?? "",
      officeHours: info.officeHours ?? "",
      bankAccount: info.bankAccount ?? "",
      bankBeneficiary: info.bankBeneficiary ?? "",
      bankName: info.bankName ?? "",
      bankSwift: info.bankSwift ?? "",
      bankNote: info.bankNote ?? "",
      boardNote: info.boardNote ?? "",
    },
    shouldValidate: "onBlur",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: communityInfoSchema(info.bankAccount) });
    },
  });
}

type ContactFormFields = ReturnType<typeof useContactForm>[1];

function AboutFields({ fields }: { fields: ContactFormFields }) {
  return (
    <section className="border-border bg-card space-y-5 rounded-2xl border p-5 shadow-xs sm:p-6">
      <SectionHeader
        title="O džematu"
        description="Kratak uvod koji posjetioci vide na stranici 'Kontakt'."
        visibilityField={fields.showAbout}
      />

      <TextareaField
        label="Tekst o džematu"
        errors={fields.aboutText.errors}
        textareaProps={{
          ...getTextareaProps(fields.aboutText),
          maxLength: ABOUT_TEXT_MAX,
          rows: 5,
          placeholder:
            "Npr. Džemat okuplja vjernike ovog kraja i radi na vjerskom i društvenom životu zajednice…",
        }}
      />
    </section>
  );
}

function ContactFields({ fields }: { fields: ContactFormFields }) {
  return (
    <section className="border-border bg-card space-y-5 rounded-2xl border p-5 shadow-xs sm:p-6">
      <SectionHeader
        title="Kontakt"
        description="Telefon, e-mail i prijemno vrijeme za opći kontakt s džematom."
        visibilityField={fields.showContact}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Telefon"
          errors={fields.contactPhone.errors}
          inputProps={{
            ...getInputProps(fields.contactPhone, { type: "tel" }),
            maxLength: PHONE_MAX,
            placeholder: "+387 …",
            autoComplete: "tel",
          }}
        />
        <Field
          label="E-mail"
          errors={fields.contactEmail.errors}
          inputProps={{
            ...getInputProps(fields.contactEmail, { type: "email" }),
            maxLength: EMAIL_MAX,
            placeholder: "kontakt@dzemat.ba",
            autoComplete: "email",
          }}
        />
      </div>

      <TextareaField
        label="Radno / prijemno vrijeme"
        hint="Kratko — npr. radnim danima od 9 do 14 sati ili nakon namaza."
        errors={fields.officeHours.errors}
        textareaProps={{
          ...getTextareaProps(fields.officeHours),
          maxLength: OFFICE_HOURS_MAX,
          rows: 3,
          placeholder: "Radnim danima od 9 do 14 sati",
        }}
      />
    </section>
  );
}

function ImamFields({ fields }: { fields: ContactFormFields }) {
  return (
    <section className="border-border bg-card space-y-5 rounded-2xl border p-5 shadow-xs sm:p-6">
      <SectionHeader
        title="Imam"
        description="Podaci o imamu džemata ostaju sačuvani i kada je prikaz isključen."
        visibilityField={fields.showImam}
      />

      <Field
        label="Ime i prezime"
        errors={fields.imamName.errors}
        inputProps={{
          ...getInputProps(fields.imamName, { type: "text" }),
          maxLength: NAME_MAX,
          placeholder: "npr. hfz. Ime Prezime",
          autoComplete: "name",
        }}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Telefon imama"
          errors={fields.imamPhone.errors}
          inputProps={{
            ...getInputProps(fields.imamPhone, { type: "tel" }),
            maxLength: PHONE_MAX,
            placeholder: "+387 …",
          }}
        />
        <Field
          label="E-mail imama"
          errors={fields.imamEmail.errors}
          inputProps={{
            ...getInputProps(fields.imamEmail, { type: "email" }),
            maxLength: EMAIL_MAX,
            placeholder: "imam@dzemat.ba",
          }}
        />
      </div>
    </section>
  );
}

function BoardFields({ fields }: { fields: ContactFormFields }) {
  return (
    <section className="border-border bg-card space-y-5 rounded-2xl border p-5 shadow-xs sm:p-6">
      <SectionHeader
        title="Džematski odbor"
        description="Javne informacije o predsjedniku odbora ili muteveliji."
        visibilityField={fields.showBoard}
      />

      <TextareaField
        label="Džematski odbor / mutevelija (nije obavezno)"
        hint="Navedite samo javne informacije, npr. ime predsjednika odbora ili mutevelije."
        errors={fields.boardNote.errors}
        textareaProps={{
          ...getTextareaProps(fields.boardNote),
          maxLength: BOARD_NOTE_MAX,
          rows: 3,
          placeholder: "Npr. Predsjednik odbora: …",
        }}
      />
    </section>
  );
}

function BankFields({
  fields,
  savedAccount,
}: {
  fields: ContactFormFields;
  savedAccount: string | null;
}) {
  const typedAccount = fields.bankAccount.value;
  const accountChanged =
    typeof typedAccount === "string" &&
    changesBankAccount(savedAccount, normalizeBankAccount(typedAccount) || null);

  return (
    <section className="border-border bg-card space-y-5 rounded-2xl border p-5 shadow-xs sm:p-6">
      <SectionHeader
        title="Žiro račun"
        description="Podaci za članarinu, sadaku i druge uplate džematu. Isti račun koriste projekti koji nemaju svoj."
        visibilityField={fields.showBank}
      />

      <Field
        label="IBAN / broj računa"
        hint="Podržan je međunarodni IBAN ili domaći transakcijski račun."
        errors={fields.bankAccount.errors}
        inputProps={{
          ...getInputProps(fields.bankAccount, { type: "text" }),
          maxLength: BANK_ACCOUNT_MAX,
          placeholder: "npr. BA391290079401028494 ili 1011320053423595",
          autoComplete: "off",
          spellCheck: false,
        }}
      />

      {accountChanged || fields.confirmAccountChange.errors ? (
        <ConfirmCheckbox
          field={fields.confirmAccountChange}
          label="Novi račun je provjeren i potvrđujem izmjenu"
        />
      ) : null}

      <Field
        label="Primalac"
        errors={fields.bankBeneficiary.errors}
        inputProps={{
          ...getInputProps(fields.bankBeneficiary, { type: "text" }),
          maxLength: BANK_BENEFICIARY_MAX,
          placeholder: `npr. Džemat ${dzemat.name}`,
        }}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Banka (nije obavezno)"
          errors={fields.bankName.errors}
          inputProps={{
            ...getInputProps(fields.bankName, { type: "text" }),
            maxLength: BANK_NAME_MAX,
            placeholder: "npr. Bosna Bank International",
          }}
        />
        <Field
          label="SWIFT / BIC (nije obavezno)"
          hint="Koristi se uglavnom za međunarodne uplate."
          errors={fields.bankSwift.errors}
          inputProps={{
            ...getInputProps(fields.bankSwift, { type: "text" }),
            maxLength: BANK_SWIFT_MAX,
            placeholder: "npr. BBIBBA22",
            autoCapitalize: "characters",
            autoComplete: "off",
            spellCheck: false,
          }}
        />
      </div>

      <TextareaField
        label="Napomena uz uplatu"
        errors={fields.bankNote.errors}
        textareaProps={{
          ...getTextareaProps(fields.bankNote),
          maxLength: BANK_NOTE_MAX,
          rows: 3,
          placeholder: "npr. U svrhu uplate navedite: članarina / sadaka",
        }}
      />
    </section>
  );
}

function LocationFields({ fields }: { fields: ContactFormFields }) {
  return (
    <section className="border-border bg-card rounded-2xl border p-5 shadow-xs sm:p-6">
      <SectionHeader
        title="Lokacija"
        description="Adresa i mapa podešavaju se u postavkama okruženja, a ovdje možete isključiti njihov javni prikaz."
        visibilityField={fields.showLocation}
      />
    </section>
  );
}
