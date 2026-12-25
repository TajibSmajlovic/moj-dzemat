import type { ReactNode } from "react";

import {
  FormProvider,
  getFormProps,
  getInputProps,
  getTextareaProps,
  useForm,
  type SubmissionResult,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";

import { ConfirmCheckbox } from "#app/components/forms/confirm-checkbox";
import { Field } from "#app/components/forms/field";
import { PanelForm, type PanelFormProps } from "#app/components/forms/panel-form";
import { TextareaField } from "#app/components/forms/textarea-field";
import { ShowOnContactPage } from "#app/features/contact/admin/components/show-on-contact-page";
import {
  ContactIntents,
  ContactSections,
  type ContactSection,
} from "#app/features/contact/admin/contact-intents";
import type { CommunityInfoRecord } from "#app/features/contact/contact";
import {
  ABOUT_TEXT_MAX,
  AboutSchema,
  BANK_BENEFICIARY_MAX,
  BANK_NAME_MAX,
  BANK_NOTE_MAX,
  bankSchema,
  changesBankAccount,
  EMAIL_MAX,
  LocationSchema,
  OFFICE_HOURS_MAX,
  ReachSchema,
} from "#app/features/contact/contact-schema";
import { normalizeBankAccount } from "#app/lib/bank-account";
import { dzemat } from "#app/lib/branding";
import { BANK_ACCOUNT_MAX, BANK_SWIFT_MAX } from "#app/lib/form-schema";
import { IntentInput } from "#app/lib/intent";

type SectionFormProps = {
  info: CommunityInfoRecord;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
  onCancel: VoidFunction;
};

const SECTION_FORM = {
  about: AboutForm,
  reach: ReachForm,
  bank: BankForm,
  location: LocationForm,
} satisfies Record<ContactSection, (props: SectionFormProps) => ReactNode>;

export function ContactSectionForm({
  section,
  ...props
}: SectionFormProps & { section: ContactSection }) {
  const Form = SECTION_FORM[section];

  return <Form {...props} />;
}

const checked = (shown: boolean) => (shown ? ("on" as const) : undefined);

function AboutForm({ info, lastResult, ...panel }: SectionFormProps) {
  const [form, fields] = useForm({
    id: "contact-about",
    lastResult,
    defaultValue: { showAbout: checked(info.showAbout), aboutText: info.aboutText },
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: AboutSchema });
    },
  });

  return (
    <SectionFrame {...panel} {...getFormProps(form)} section={ContactSections.About}>
      <TextareaField
        label="Tekst o džematu"
        errors={fields.aboutText.errors}
        textareaProps={{
          ...getTextareaProps(fields.aboutText),
          maxLength: ABOUT_TEXT_MAX,
          rows: 8,
          placeholder:
            "Npr. Džemat okuplja vjernike ovog kraja i radi na vjerskom i društvenom životu zajednice…",
        }}
      />
      <ShowOnContactPage field={fields.showAbout} />
    </SectionFrame>
  );
}

function ReachForm({ info, lastResult, ...panel }: SectionFormProps) {
  const [form, fields] = useForm({
    id: "contact-reach",
    lastResult,
    defaultValue: {
      showContact: checked(info.showContact),
      contactEmail: info.contactEmail,
      officeHours: info.officeHours,
    },
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: ReachSchema });
    },
  });

  return (
    <SectionFrame {...panel} {...getFormProps(form)} section={ContactSections.Reach}>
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
      <TextareaField
        label="Prijemno vrijeme"
        hint="Kratko, npr. radnim danima od 9 do 14 sati ili nakon namaza."
        errors={fields.officeHours.errors}
        textareaProps={{
          ...getTextareaProps(fields.officeHours),
          maxLength: OFFICE_HOURS_MAX,
          rows: 3,
        }}
      />
      <ShowOnContactPage field={fields.showContact} />
    </SectionFrame>
  );
}

function BankForm({ info, lastResult, ...panel }: SectionFormProps) {
  const [form, fields] = useForm({
    id: "contact-bank",
    lastResult,
    defaultValue: {
      showBank: checked(info.showBank),
      bankAccount: info.bankAccount,
      bankBeneficiary: info.bankBeneficiary,
      bankName: info.bankName,
      bankSwift: info.bankSwift,
      bankNote: info.bankNote,
    },
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: bankSchema(info.bankAccount) });
    },
  });
  const typedAccount = fields.bankAccount.value;
  const accountChanged =
    typeof typedAccount === "string" &&
    changesBankAccount(info.bankAccount, normalizeBankAccount(typedAccount) || null);

  return (
    <SectionFrame {...panel} {...getFormProps(form)} section={ContactSections.Bank}>
      <p className="text-muted-foreground text-sm">
        Podaci za članarinu, sadaku i druge uplate džematu. Isti račun koriste projekti koji nemaju
        svoj.
      </p>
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
        <FormProvider context={form.context}>
          <ConfirmCheckbox
            field={fields.confirmAccountChange}
            label="Novi račun je provjeren i potvrđujem izmjenu"
          />
        </FormProvider>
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
      <TextareaField
        label="Napomena uz uplatu (nije obavezno)"
        errors={fields.bankNote.errors}
        textareaProps={{
          ...getTextareaProps(fields.bankNote),
          maxLength: BANK_NOTE_MAX,
          rows: 3,
          placeholder: "npr. U svrhu uplate navedite: članarina / sadaka",
        }}
      />
      <ShowOnContactPage field={fields.showBank} />
    </SectionFrame>
  );
}

function LocationForm({ info, lastResult, ...panel }: SectionFormProps) {
  const [form, fields] = useForm({
    id: "contact-location",
    lastResult,
    defaultValue: { showLocation: checked(info.showLocation) },
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: LocationSchema });
    },
  });

  return (
    <SectionFrame {...panel} {...getFormProps(form)} section={ContactSections.Location}>
      <p className="text-muted-foreground text-sm">
        Adresa i mapa su dio postavki aplikacije. Ovdje birate da li ih posjetioci vide.
      </p>
      <ShowOnContactPage field={fields.showLocation} />
    </SectionFrame>
  );
}

function SectionFrame({
  section,
  children,
  ...panel
}: PanelFormProps & { section: ContactSection }) {
  return (
    <PanelForm {...panel}>
      <IntentInput intent={ContactIntents.SaveSection} />
      <IntentInput field="section" intent={section} />
      {children}
    </PanelForm>
  );
}
