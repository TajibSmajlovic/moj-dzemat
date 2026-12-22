import { z } from "zod";

import { toIban } from "#app/lib/bank-account";
import {
  checkbox,
  optionalBankAccount,
  optionalPhone,
  optionalSwift,
  optionalText,
  PHONE_MAX,
} from "#app/lib/form-schema";

/** Soft upper bounds for contact fields kept short for a community page. */
export const ABOUT_TEXT_MAX = 2000;
export const NAME_MAX = 120;
export const EMAIL_MAX = 120;
export const OFFICE_HOURS_MAX = 300;
export const BANK_BENEFICIARY_MAX = 120;
export const BANK_NAME_MAX = 120;
export const BANK_NOTE_MAX = 300;
export const BOARD_NOTE_MAX = 500;

const CHECKED_FORM_VALUES = new Set<unknown>([true, "on", "true"]);

const visibilityFlag = z.preprocess((value) => CHECKED_FORM_VALUES.has(value), z.boolean());

function optionalEmail(tooLongMessage: string, invalidMessage: string) {
  return z
    .string()
    .trim()
    .max(EMAIL_MAX, tooLongMessage)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null))
    .refine((value) => value === null || z.email().safeParse(value).success, invalidMessage);
}

export const CommunityInfoFormSchema = z
  .object({
    showAbout: visibilityFlag,
    showContact: visibilityFlag,
    showImam: visibilityFlag,
    showBoard: visibilityFlag,
    showBank: visibilityFlag,
    showLocation: visibilityFlag,
    aboutText: optionalText(
      ABOUT_TEXT_MAX,
      `Tekst o džematu može imati najviše ${ABOUT_TEXT_MAX} znakova.`,
    ),
    imamName: optionalText(NAME_MAX, `Ime imama može imati najviše ${NAME_MAX} znakova.`),
    imamPhone: optionalPhone(
      `Telefon imama može imati najviše ${PHONE_MAX} znakova.`,
      "Unesite ispravan telefon imama.",
    ),
    imamEmail: optionalEmail(
      `E-mail imama može imati najviše ${EMAIL_MAX} znakova.`,
      "Unesite ispravnu e-mail adresu imama.",
    ),
    contactPhone: optionalPhone(
      `Kontakt telefon može imati najviše ${PHONE_MAX} znakova.`,
      "Unesite ispravan kontakt telefon.",
    ),
    contactEmail: optionalEmail(
      `Kontakt e-mail adresa može imati najviše ${EMAIL_MAX} znakova.`,
      "Unesite ispravnu kontaktnu e-mail adresu.",
    ),
    officeHours: optionalText(
      OFFICE_HOURS_MAX,
      `Radno vrijeme može imati najviše ${OFFICE_HOURS_MAX} znakova.`,
    ),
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
    boardNote: optionalText(
      BOARD_NOTE_MAX,
      `Napomena o odboru može imati najviše ${BOARD_NOTE_MAX} znakova.`,
    ),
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
  });

/** Whether people would now pay a different account. The same one may be typed as an IBAN. */
export function changesBankAccount(saved: string | null, next: string | null): boolean {
  return saved !== null && next !== null && toIban(saved) !== toIban(next);
}

/** The form as submitted, where a different account needs an explicit confirmation. */
export function communityInfoSchema(savedAccount: string | null) {
  return CommunityInfoFormSchema.safeExtend({
    confirmAccountChange: checkbox,
  }).superRefine((values, context) => {
    if (changesBankAccount(savedAccount, values.bankAccount) && !values.confirmAccountChange) {
      context.addIssue({
        code: "custom",
        path: ["confirmAccountChange"],
        message: "Mijenjate račun za uplate. Provjerite broj i potvrdite izmjenu.",
      });
    }
  });
}

export type CommunityInfoFormValues = z.infer<typeof CommunityInfoFormSchema>;
