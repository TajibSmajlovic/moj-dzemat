import type { ReactNode } from "react";

import {
  getFormProps,
  getInputProps,
  getSelectProps,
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
import { SelectField } from "#app/components/forms/select-field";
import { TextareaField } from "#app/components/forms/textarea-field";
import { Button } from "#app/components/ui/button";
import { Checkbox } from "#app/components/ui/checkbox";
import { FundingIntents } from "#app/features/projects/admin/project-intents";
import {
  CONTRIBUTION_LABEL,
  type CommunityAccount,
} from "#app/features/projects/project-contributions";
import {
  changesAccount,
  contributionsSchema,
  INSTRUCTIONS_MAX,
  PAYMENT_TEXT_MAX,
  type ContributionSettings,
} from "#app/features/projects/project-schema";
import {
  FUNDRAISING_LABEL,
  PROJECT_FUNDRAISING,
  type ProjectFundraising,
} from "#app/features/projects/project-status";
import {
  bankAccountLabel,
  formatBankAccount,
  isValidDomesticAccount,
  normalizeBankAccount,
  toDomesticAccount,
  toIban,
} from "#app/lib/bank-account";
import { BANK_ACCOUNT_MAX, BANK_SWIFT_MAX, PHONE_MAX } from "#app/lib/form-schema";
import { IntentInput } from "#app/lib/intent";

type Props = {
  fundraising: ProjectFundraising;
  settings: ContributionSettings | null;
  communityAccount: CommunityAccount | null;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
};

export function ContributionsForm(props: Props) {
  const { settings, communityAccount, submitting } = props;
  const [form, fields] = useContributionsForm(props);
  const source = fields.accountSource.value === "community" ? "community" : "dedicated";
  const accountChanged = changesAccount(settings, {
    accountSource: source,
    domesticAccount: accountOrNull(fields.domesticAccount.value, toDomesticAccount),
    foreignIban: accountOrNull(fields.foreignIban.value, toIban),
  });

  return (
    <EditorForm method="post" {...getFormProps(form)} className="space-y-6">
      <IntentInput intent={FundingIntents.SaveContributions} />

      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          label="Status prikupljanja"
          hint="Podaci za uplatu se prikazuju samo dok je prikupljanje aktivno. Prikupljeni iznos ostaje vidljiv."
          errors={fields.fundraising.errors}
          selectProps={getSelectProps(fields.fundraising)}
        >
          {PROJECT_FUNDRAISING.map((status) => (
            <option key={status} value={status}>
              {FUNDRAISING_LABEL[status]}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Račun za uplate"
          hint="Račun džemata se uređuje na stranici Kontakt i ovdje se mijenja sam."
          errors={fields.accountSource.errors}
          selectProps={getSelectProps(fields.accountSource)}
        >
          <option value="dedicated">Poseban račun projekta</option>
          <option value="community">Račun džemata s Kontakta</option>
        </SelectField>
      </div>

      {source === "community" ? <CommunityAccountNote account={communityAccount} /> : null}

      <DomesticFields fields={fields} dedicated={source === "dedicated"} />
      <ForeignFields
        fields={fields}
        dedicated={source === "dedicated"}
        onUseDomesticAccount={(iban) =>
          form.update({ name: fields.foreignIban.name, value: iban, validated: false })
        }
      />
      <PersonalFields fields={fields} />

      {accountChanged || fields.confirmAccountChange.errors ? (
        <ConfirmCheckbox
          field={fields.confirmAccountChange}
          label="Novi račun je provjeren i potvrđujem izmjenu"
        />
      ) : null}

      <FormActions sticky>
        <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={submitting}>
          {submitting ? "Spremanje…" : "Spremi način uplate"}
        </Button>
      </FormActions>
    </EditorForm>
  );
}

function accountOrNull(value: unknown, convert: (account: string) => string): string | null {
  const account = typeof value === "string" ? normalizeBankAccount(value) : "";

  return account ? convert(account) : null;
}

function checkboxValue(enabled: boolean | undefined): string {
  return enabled ? "on" : "";
}

function useContributionsForm({ fundraising, settings, lastResult }: Props) {
  return useForm({
    id: "project-contributions",
    lastResult,
    defaultValue: {
      ...settings,
      fundraising,
      accountSource: settings?.accountSource ?? "dedicated",
      domesticEnabled: checkboxValue(settings?.domesticEnabled),
      foreignEnabled: checkboxValue(settings?.foreignEnabled),
      personalEnabled: checkboxValue(settings?.personalEnabled),
    },
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: contributionsSchema(settings) });
    },
  });
}

type Fields = ReturnType<typeof useContributionsForm>[1];

function MethodSection({
  title,
  description,
  enabledField,
  children,
}: {
  title: string;
  description: string;
  enabledField: FieldMetadata<unknown>;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="border-border bg-card space-y-5 rounded-2xl border p-4 shadow-xs sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold">{title}</h3>
          <p className="text-muted-foreground mt-1 text-sm">{description}</p>
        </div>
        <label
          htmlFor={enabledField.id}
          className="text-muted-foreground flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-sm font-medium"
        >
          <Checkbox
            id={enabledField.id}
            name={enabledField.name}
            value="on"
            defaultChecked={enabledField.initialValue === "on"}
            aria-label={`Prikaži ${title.toLocaleLowerCase("bs-BA")}`}
          />
          Prikaži posjetiocima
        </label>
      </div>
      {children}
    </section>
  );
}

function TextField({
  field,
  label,
  maxLength = PAYMENT_TEXT_MAX,
  hint,
  type = "text",
}: {
  field: FieldMetadata<string | null | undefined>;
  label: string;
  maxLength?: number;
  hint?: string;
  type?: "text" | "tel";
}) {
  return (
    <Field
      label={label}
      hint={hint}
      errors={field.errors}
      inputProps={{ ...getInputProps(field, { type }), maxLength, autoComplete: "off" }}
    />
  );
}

function CommunityAccountNote({ account }: { account: CommunityAccount | null }) {
  return account ? (
    <p className="bg-muted/40 rounded-xl border p-4 text-sm">
      {account.recipient}, {account.bank ?? "banka nije unesena"}.{" "}
      {bankAccountLabel(account.account)}: {formatBankAccount(account.account)}.
      {account.swift ? null : " Za uplate iz inostranstva na Kontaktu nedostaje SWIFT/BIC."}
    </p>
  ) : (
    <p
      role="alert"
      className="border-destructive/40 text-destructive rounded-xl border p-4 text-sm"
    >
      Na stranici Kontakt nema javnog računa, pa posjetioci neće vidjeti podatke za bankovnu uplatu.
      Unesite račun na Kontaktu ili odaberite poseban račun projekta.
    </p>
  );
}

function DomesticFields({ fields, dedicated }: { fields: Fields; dedicated: boolean }) {
  return (
    <MethodSection
      title={CONTRIBUTION_LABEL.domestic}
      description="Podaci za uplatnicu ili domaće internet bankarstvo."
      enabledField={fields.domesticEnabled}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {dedicated ? (
          <>
            <TextField field={fields.domesticRecipient} label="Primalac" />
            <TextField
              field={fields.domesticAccount}
              label="Broj računa"
              maxLength={BANK_ACCOUNT_MAX}
              hint="16 cifara. Kontrolne cifre provjeravamo automatski."
            />
            <TextField field={fields.domesticBank} label="Banka (nije obavezno)" />
          </>
        ) : null}
        <TextField field={fields.domesticPurpose} label="Svrha uplate (nije obavezno)" />
      </div>
    </MethodSection>
  );
}

function ForeignFields({
  fields,
  dedicated,
  onUseDomesticAccount,
}: {
  fields: Fields;
  dedicated: boolean;
  onUseDomesticAccount: (iban: string) => void;
}) {
  const domestic = accountOrNull(fields.domesticAccount.value, toDomesticAccount);
  const suggestedIban =
    domestic && isValidDomesticAccount(domestic) && !fields.foreignIban.value
      ? toIban(domestic)
      : null;

  return (
    <MethodSection
      title={CONTRIBUTION_LABEL.foreign}
      description="Podaci koje traži banka u inostranstvu."
      enabledField={fields.foreignEnabled}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {dedicated ? <TextField field={fields.foreignRecipient} label="Primalac" /> : null}
        <TextField field={fields.foreignRecipientAddress} label="Adresa primaoca" />
        {dedicated ? (
          <>
            <div className="space-y-2">
              <TextField field={fields.foreignIban} label="IBAN" maxLength={BANK_ACCOUNT_MAX} />
              {suggestedIban ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-auto min-h-10 whitespace-normal"
                  onClick={() => onUseDomesticAccount(suggestedIban)}
                >
                  Upiši IBAN domaćeg računa
                </Button>
              ) : null}
            </div>
            <TextField
              field={fields.foreignSwift}
              label="SWIFT / BIC"
              maxLength={BANK_SWIFT_MAX}
              hint="8 ili 11 znakova."
            />
            <TextField field={fields.foreignBank} label="Banka" />
          </>
        ) : null}
        <TextField field={fields.foreignBankAddress} label="Adresa banke (nije obavezno)" />
        <TextField field={fields.foreignPurpose} label="Svrha uplate (nije obavezno)" />
      </div>
    </MethodSection>
  );
}

function PersonalFields({ fields }: { fields: Fields }) {
  return (
    <MethodSection
      title={CONTRIBUTION_LABEL.personal}
      description="Osoba kojoj se donacija može predati. Ime i telefon postaju javni, pa ih objavite samo uz njenu saglasnost."
      enabledField={fields.personalEnabled}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField field={fields.personalContact} label="Kontakt osoba" />
        <TextField field={fields.personalPhone} label="Telefon" type="tel" maxLength={PHONE_MAX} />
      </div>
      <TextareaField
        label="Uputa (nije obavezno)"
        errors={fields.personalInstructions.errors}
        textareaProps={{
          ...getTextareaProps(fields.personalInstructions),
          maxLength: INSTRUCTIONS_MAX,
          rows: 3,
          placeholder: "npr. Poslije džuma-namaza u džamiji.",
        }}
      />
    </MethodSection>
  );
}
