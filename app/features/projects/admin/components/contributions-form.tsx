import { useState, type ComponentProps, type ReactNode } from "react";
import { href, Link } from "react-router";

import {
  FormProvider,
  getFormProps,
  getTextareaProps,
  useForm,
  useFormMetadata,
  type FieldMetadata,
  type SubmissionResult,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { ChevronDown } from "lucide-react";

import { ConfirmCheckbox } from "#app/components/forms/confirm-checkbox";
import { EditorForm } from "#app/components/forms/editor-form";
import { FieldError } from "#app/components/forms/field-frame";
import { InputField } from "#app/components/forms/input-field";
import { TextareaField } from "#app/components/forms/textarea-field";
import { useOwnField } from "#app/components/forms/use-own-field";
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
  formatBankAccount,
  isValidDomesticAccount,
  normalizeBankAccount,
  toDomesticAccount,
  toIban,
} from "#app/lib/bank-account";
import { cn } from "#app/lib/cn";
import { BANK_ACCOUNT_MAX, BANK_SWIFT_MAX } from "#app/lib/form-schema";
import { IntentInput } from "#app/lib/intent";

/** Someone from the contact page who can take a donation. */
type Recipient = { id: string; role: string; name: string | null; phone: string | null };

type Props = {
  settings: ContributionSettings | null;
  communityAccount: CommunityAccount | null;
  contacts: Recipient[];
  /** Chooses `personalContactId` from the contacts. */
  contactPicker: ReactNode;
  canEditContacts: boolean;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
};

export function ContributionsForm(props: Props) {
  const { settings, communityAccount, contacts, contactPicker, submitting } = props;
  const [form, fields] = useContributionsForm(props);
  const source = fields.accountSource.value === "community" ? "community" : "dedicated";
  const accountChanged = changesAccount(settings, {
    accountSource: source,
    domesticAccount: accountOrNull(fields.domesticAccount.value, toDomesticAccount),
    foreignIban: accountOrNull(fields.foreignIban.value, toIban),
  });

  return (
    <EditorForm method="post" {...getFormProps(form)} className="space-y-6">
      <FormProvider context={form.context}>
        <IntentInput intent={FundingIntents.SaveContributions} />

        <fieldset>
          <legend className="mb-2 text-sm font-medium">Na koji račun se uplaćuje?</legend>
          <div className="grid gap-3 md:grid-cols-2">
            <AccountOption field={fields.accountSource} value="community" title="Račun džemata">
              <CommunityAccountNote canEdit={props.canEditContacts} account={communityAccount} />
            </AccountOption>
            <AccountOption
              field={fields.accountSource}
              value="dedicated"
              title="Poseban račun za ovaj projekat"
            >
              Podatke upisujete ispod i vrijede samo za ovaj projekat.
            </AccountOption>
          </div>
        </fieldset>

        <div className="border-border bg-card divide-border divide-y rounded-2xl border shadow-xs">
          <DomesticFields formId={form.id} dedicated={source === "dedicated"} />
          <ForeignFields
            formId={form.id}
            dedicated={source === "dedicated"}
            onUseDomesticAccount={(iban) =>
              form.update({ name: fields.foreignIban.name, value: iban, validated: false })
            }
          />
          <PersonalFields
            canEditContacts={props.canEditContacts}
            formId={form.id}
            contacts={contacts}
            contactPicker={contactPicker}
          />
        </div>

        {accountChanged || fields.confirmAccountChange.errors ? (
          <ConfirmCheckbox
            field={fields.confirmAccountChange}
            label="Novi račun je provjeren i potvrđujem izmjenu"
          />
        ) : null}

        <div className="flex justify-end">
          <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={submitting}>
            {submitting ? "Čuvanje…" : "Sačuvaj način uplate"}
          </Button>
        </div>
      </FormProvider>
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

function useContributionsForm({ settings, communityAccount, lastResult }: Props) {
  return useForm({
    id: "project-contributions",
    lastResult,
    defaultValue: {
      ...settings,
      // Most projects collect on the account people already know.
      accountSource: settings?.accountSource ?? (communityAccount ? "community" : "dedicated"),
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

type FormId = ReturnType<typeof useContributionsForm>[0]["id"];

function AccountOption({
  field,
  value,
  title,
  children,
}: {
  field: FieldMetadata<unknown>;
  value: ContributionSettings["accountSource"];
  title: string;
  children: ReactNode;
}) {
  const id = `${field.id}-${value}`;

  return (
    <div className="border-border bg-card has-checked:border-primary has-checked:ring-primary relative flex gap-3 rounded-xl border p-4 has-checked:ring-1">
      <input
        id={id}
        type="radio"
        name={field.name}
        value={value}
        defaultChecked={field.initialValue === value}
        aria-describedby={`${id}-details`}
        className="accent-primary relative z-10 mt-0.5 size-4 shrink-0"
      />
      <div className="min-w-0 text-sm">
        {/* The label covers the whole option; links inside stay above it. */}
        <label htmlFor={id} className="cursor-pointer font-semibold after:absolute after:inset-0">
          {title}
        </label>
        <div id={`${id}-details`} className="text-muted-foreground mt-1">
          {children}
        </div>
      </div>
    </div>
  );
}

/** One line per method. The details open for editing, and by themselves when something is missing. */
function MethodSection({
  title,
  summary,
  incomplete = false,
  enabledField: formEnabledField,
  detailFields,
  children,
}: {
  title: string;
  summary: string;
  /** Lacks what a shown method needs. */
  incomplete?: boolean;
  enabledField: FieldMetadata<unknown>;
  detailFields: FieldMetadata<unknown>[];
  children: ReactNode;
}) {
  const [opened, setOpened] = useState(false);
  const enabledField = useOwnField(formEnabledField);
  const { allErrors } = useFormMetadata(enabledField.formId);
  const invalid = detailFields.some(({ name }) => allErrors[name]?.length);
  const open = opened || invalid || (incomplete && enabledField.value === "on");
  const detailsId = `${enabledField.id}-details`;

  return (
    <section aria-label={title} className="p-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="min-w-0 flex-1 basis-52">
          <h3 className="font-sans font-medium">{title}</h3>
          <p className="text-muted-foreground text-sm wrap-anywhere">{summary}</p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            className="text-primary min-h-11"
            aria-expanded={open}
            aria-controls={detailsId}
            aria-label={`Uredi: ${title}`}
            onClick={() => setOpened(!open)}
          >
            Uredi
            <ChevronDown
              className={cn("h-4 w-4 transition-transform", open && "rotate-180")}
              aria-hidden="true"
            />
          </Button>
          <label
            htmlFor={enabledField.id}
            className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium"
          >
            <Checkbox
              id={enabledField.id}
              name={enabledField.name}
              value="on"
              defaultChecked={enabledField.initialValue === "on"}
              aria-label={`Prikaži: ${title}`}
              onCheckedChange={(checked) => {
                if (checked === true) setOpened(true);
              }}
            />
            Prikaži
          </label>
        </div>
      </div>
      <div id={detailsId} hidden={!open} className="space-y-5 pt-4 pb-2">
        {children}
      </div>
    </section>
  );
}

function TextField(props: Omit<ComponentProps<typeof InputField>, "type">) {
  return <InputField type="text" maxLength={PAYMENT_TEXT_MAX} {...props} />;
}

function CommunityAccountNote({
  account,
  canEdit,
}: {
  account: CommunityAccount | null;
  canEdit: boolean;
}) {
  return (
    <>
      {account ? (
        <>
          <p>{[account.recipient, account.bank].filter(Boolean).join(", ")}</p>
          <p className="text-foreground font-mono tabular-nums">
            {formatBankAccount(account.account)}
          </p>
          {account.swift ? null : <p>Za uplate iz inostranstva još nedostaje SWIFT/BIC.</p>}
        </>
      ) : (
        <p>Na Kontaktu još nema javnog računa.</p>
      )}
      {canEdit ? (
        <Link
          to={href("/admin/kontakt")}
          className="text-primary relative z-10 inline-flex min-h-9 items-center font-medium underline-offset-4 hover:underline"
        >
          {account ? "Uredi na Kontaktu" : "Unesi na Kontaktu"}
        </Link>
      ) : null}
    </>
  );
}

function text(field: FieldMetadata<string | null | undefined>): string {
  return typeof field.value === "string" ? field.value.trim() : "";
}

function accountSummary(value: string, dedicated: boolean): string {
  if (!dedicated) return "Na račun džemata";

  return value ? formatBankAccount(normalizeBankAccount(value)) : "Račun još nije unesen";
}

function DomesticFields({ formId, dedicated }: { formId: FormId; dedicated: boolean }) {
  const fields = useFormMetadata(formId).getFieldset();

  return (
    <MethodSection
      title={CONTRIBUTION_LABEL.domestic}
      summary={accountSummary(text(fields.domesticAccount), dedicated)}
      incomplete={dedicated && !text(fields.domesticAccount)}
      enabledField={fields.domesticEnabled}
      detailFields={[
        fields.domesticRecipient,
        fields.domesticAccount,
        fields.domesticBank,
        fields.domesticPurpose,
      ]}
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
  formId,
  dedicated,
  onUseDomesticAccount,
}: {
  formId: FormId;
  dedicated: boolean;
  onUseDomesticAccount: (iban: string) => void;
}) {
  const fields = useFormMetadata(formId).getFieldset();
  const domestic = accountOrNull(fields.domesticAccount.value, toDomesticAccount);
  const suggestedIban =
    domestic && isValidDomesticAccount(domestic) && !fields.foreignIban.value
      ? toIban(domestic)
      : null;

  return (
    <MethodSection
      title={CONTRIBUTION_LABEL.foreign}
      summary={accountSummary(text(fields.foreignIban), dedicated)}
      incomplete={!text(fields.foreignRecipientAddress) || (dedicated && !text(fields.foreignIban))}
      enabledField={fields.foreignEnabled}
      detailFields={[
        fields.foreignRecipient,
        fields.foreignRecipientAddress,
        fields.foreignIban,
        fields.foreignSwift,
        fields.foreignBank,
        fields.foreignBankAddress,
        fields.foreignPurpose,
      ]}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {dedicated ? <TextField field={fields.foreignRecipient} label="Primalac" /> : null}
        <TextField field={fields.foreignRecipientAddress} label="Adresa primaoca" />
        {dedicated ? (
          <>
            <div className="space-y-4">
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

function PersonalFields({
  formId,
  contacts,
  contactPicker,
  canEditContacts,
}: Pick<Props, "canEditContacts" | "contacts" | "contactPicker"> & { formId: FormId }) {
  const fields = useFormMetadata(formId).getFieldset();
  const contactId = text(fields.personalContactId);
  const recipient = contacts.find(({ id }) => id === contactId);
  const { errorId, errors } = fields.personalContactId;

  return (
    <MethodSection
      title={CONTRIBUTION_LABEL.personal}
      summary={
        recipient
          ? [recipient.name ?? recipient.role, recipient.phone].filter(Boolean).join(", ")
          : "Osoba kojoj se donacija može predati"
      }
      incomplete={!recipient}
      enabledField={fields.personalEnabled}
      detailFields={[fields.personalContactId, fields.personalInstructions]}
    >
      <fieldset className="min-w-0 pb-1" aria-describedby={errors ? errorId : undefined}>
        <legend className="text-sm font-medium">Ko prima donaciju?</legend>
        <p className="text-muted-foreground mt-1 mb-3 text-xs leading-5">
          Ime i broj postaju javni, pa osobu prvo pitajte da li pristaje.
          {canEditContacts ? (
            <>
              {" "}
              Mijenjate ih na stranici{" "}
              <Link
                to={href("/admin/kontakt")}
                className="text-primary font-medium hover:underline"
              >
                Kontakt
              </Link>
              , svuda odjednom.
            </>
          ) : null}
        </p>
        {contactPicker}
        {errors ? (
          <FieldError id={errorId} className="mt-1.5">
            {errors[0]}
          </FieldError>
        ) : null}
      </fieldset>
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
