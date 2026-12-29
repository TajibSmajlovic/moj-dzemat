import { z } from "zod";

import type { ContactSection } from "#app/features/contact/admin/contact-intents";
import { toIban } from "#app/lib/bank-account";
import {
  checkbox,
  optionalBankAccount,
  optionalPhone,
  optionalSwift,
  optionalText,
  PHONE_MAX,
  requiredString,
} from "#app/lib/form-schema";

/** Soft upper bounds for contact fields kept short for a community page. */
export const ABOUT_TEXT_MAX = 2000;
export const ROLE_MAX = 80;
export const NAME_MAX = 120;
export const EMAIL_MAX = 120;
export const NOTE_MAX = 500;
export const OFFICE_HOURS_MAX = 300;
export const BANK_BENEFICIARY_MAX = 120;
export const BANK_NAME_MAX = 120;
export const BANK_NOTE_MAX = 300;

const optionalEmail = z
  .string()
  .trim()
  .max(EMAIL_MAX, `E-mail adresa može imati najviše ${EMAIL_MAX} znakova.`)
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine(
    (value) => value === null || z.email().safeParse(value).success,
    "Unesite ispravnu e-mail adresu.",
  );

/** Guides and projects show the number of every contact chosen for them, so there it is required. */
export function contactSchema({ phoneRequired }: { phoneRequired: boolean }) {
  return z
    .object({
      role: requiredString("Unesite ko je to, npr. Imam.").max(
        ROLE_MAX,
        `Može imati najviše ${ROLE_MAX} znakova.`,
      ),
      name: optionalText(NAME_MAX, `Ime može imati najviše ${NAME_MAX} znakova.`),
      phone: optionalPhone(
        `Telefon može imati najviše ${PHONE_MAX} znakova.`,
        "Unesite ispravan broj telefona.",
      ).refine(
        (phone) => !phoneRequired || phone,
        "Unesite broj. Posjetioci ga zovu iz upute ili s projekta.",
      ),
      email: optionalEmail,
      note: optionalText(NOTE_MAX, `Napomena može imati najviše ${NOTE_MAX} znakova.`),
      onContactPage: checkbox,
    })
    .refine(({ name, phone, email, note }) => name ?? phone ?? email ?? note, {
      path: ["phone"],
      error: "Unesite barem broj, e-mail, ime ili napomenu.",
    });
}

export type ContactInput = z.input<ReturnType<typeof contactSchema>>;
export type ContactValues = z.output<ReturnType<typeof contactSchema>>;

export const AboutSchema = z.object({
  showAbout: checkbox,
  aboutText: optionalText(
    ABOUT_TEXT_MAX,
    `Tekst o džematu može imati najviše ${ABOUT_TEXT_MAX} znakova.`,
  ),
});

export const ReachSchema = z.object({
  showContact: checkbox,
  contactEmail: optionalEmail,
  officeHours: optionalText(
    OFFICE_HOURS_MAX,
    `Prijemno vrijeme može imati najviše ${OFFICE_HOURS_MAX} znakova.`,
  ),
});

export const LocationSchema = z.object({ showLocation: checkbox });

/** Whether people would now pay a different account. The same one may be typed as an IBAN. */
export function changesBankAccount(saved: string | null, next: string | null): boolean {
  return saved !== null && next !== null && toIban(saved) !== toIban(next);
}

/** A different account needs an explicit confirmation. */
export function bankSchema(savedAccount: string | null) {
  return z
    .object({
      showBank: checkbox,
      bankAccount: optionalBankAccount(),
      bankBeneficiary: optionalText(
        BANK_BENEFICIARY_MAX,
        `Naziv primaoca može imati najviše ${BANK_BENEFICIARY_MAX} znakova.`,
      ),
      bankName: optionalText(
        BANK_NAME_MAX,
        `Naziv banke može imati najviše ${BANK_NAME_MAX} znakova.`,
      ),
      bankSwift: optionalSwift(),
      bankNote: optionalText(
        BANK_NOTE_MAX,
        `Napomena uz račun može imati najviše ${BANK_NOTE_MAX} znakova.`,
      ),
      confirmAccountChange: checkbox,
    })
    .superRefine((value, context) => {
      const hasSupportingBankDetails = Boolean(
        value.bankBeneficiary ?? value.bankName ?? value.bankSwift ?? value.bankNote,
      );

      if (hasSupportingBankDetails && !value.bankAccount) {
        context.addIssue({
          code: "custom",
          path: ["bankAccount"],
          message: "Unesite IBAN ili broj računa za navedene bankovne podatke.",
        });
      }

      if (value.bankAccount && !value.bankBeneficiary) {
        context.addIssue({
          code: "custom",
          path: ["bankBeneficiary"],
          message: "Unesite naziv primaoca za ovaj račun.",
        });
      }

      if (changesBankAccount(savedAccount, value.bankAccount) && !value.confirmAccountChange) {
        context.addIssue({
          code: "custom",
          path: ["confirmAccountChange"],
          message: "Mijenjate račun za uplate. Provjerite broj i potvrdite izmjenu.",
        });
      }
    })
    .transform(({ confirmAccountChange: _confirmed, ...bank }) => bank);
}

export function contactSectionSchema(section: ContactSection, savedAccount: string | null) {
  return {
    about: AboutSchema,
    reach: ReachSchema,
    bank: bankSchema(savedAccount),
    location: LocationSchema,
  }[section];
}

export type ContactSectionValues = z.output<ReturnType<typeof contactSectionSchema>>;
