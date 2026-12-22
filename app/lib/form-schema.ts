import { z } from "zod";

import { isValidBankAccount, normalizeBankAccount } from "#app/lib/bank-account";
import { isValidYmd, ymdToUtcDate } from "#app/lib/date";

export const PHONE_MAX = 40;
export const BANK_ACCOUNT_MAX = 64;
export const BANK_SWIFT_MAX = 11;

/**
   Browsers send a checked checkbox as "on" and leave an unchecked one out. Any
   other value is refused, so a malformed form does not pass as unchecked.
 */
export const checkbox = z
  .literal("on")
  .optional()
  .transform((value) => value === "on");

type StringFieldOptions = {
  trim?: boolean;
};

export function requiredString(message: string, options: StringFieldOptions = {}) {
  let schema = z.string({ error: message });

  if (options.trim ?? true) {
    schema = schema.trim();
  }

  return schema.min(1, message);
}

type EmailFieldOptions = {
  requiredMessage?: string;
  invalidMessage?: string;
};

export function emailField(options: EmailFieldOptions = {}) {
  // `.check()` keeps the email check after trimming, as the deprecated
  // `.email()` method did, and keeps the schema a `ZodString`.
  return requiredString(options.requiredMessage ?? "E-mail je obavezan.").check(
    z.email(options.invalidMessage ?? "Unesite ispravnu e-mail adresu."),
  );
}

type PasswordFieldOptions = {
  requiredMessage?: string;
  minLength?: number;
  minLengthMessage?: string;
  maxBytes?: number;
  maxBytesMessage?: string;
};

export function passwordField(options: PasswordFieldOptions = {}) {
  const minLength = options.minLength ?? 1;
  const requiredMessage = options.requiredMessage ?? "Lozinka je obavezna.";

  return z
    .string({ error: requiredMessage })
    .min(
      minLength,
      minLength === 1 ? requiredMessage : (options.minLengthMessage ?? requiredMessage),
    )
    .refine(
      (password) =>
        options.maxBytes === undefined ||
        new TextEncoder().encode(password).length <= options.maxBytes,
      { error: options.maxBytesMessage ?? "Lozinka je preduga." },
    );
}

/**
   Optional trimmed string that becomes `null` when empty. Keeps the
   public page branching on `field != null` instead of empty strings.
 */
export function optionalText(max: number, tooLongMessage: string) {
  return z
    .string()
    .trim()
    .max(max, tooLongMessage)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));
}

/** A clock time from a time input, as minutes after midnight. */
export const clockMinute = z
  .string()
  .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, "Unesite ispravno vrijeme (format: SS:MM).")
  .transform((value) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3)));

/** A calendar day from a date input, stored as UTC midnight. */
export const optionalDay = z
  .string()
  .trim()
  .optional()
  .refine((value) => !value || isValidYmd(value), "Unesite ispravan datum.")
  .transform((value) => (value ? ymdToUtcDate(value) : null));

/**
   Phone numbers stay presentation-friendly while rejecting arbitrary prose.
   Six digits is deliberately permissive enough for local and short numbers.
 */
export function optionalPhone(tooLongMessage: string, invalidMessage: string) {
  return z
    .string()
    .trim()
    .max(PHONE_MAX, tooLongMessage)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null))
    .refine(
      (value) =>
        value === null ||
        (/^\+?[0-9][0-9 ()/.-]*$/.test(value) && (value.match(/\d/g)?.length ?? 0) >= 6),
      invalidMessage,
    );
}

/**
   Supports both an IBAN and the domestic transaction-account numbers
   commonly published by Bosnian Islamic Community organizations.
 */
export function optionalBankAccount() {
  return z
    .string()
    .trim()
    .max(BANK_ACCOUNT_MAX, `Broj računa može imati najviše ${BANK_ACCOUNT_MAX} znakova.`)
    .optional()
    .transform((value) => {
      if (!value || value.length === 0) return null;

      return normalizeBankAccount(value);
    })
    .refine(
      (value) => value === null || isValidBankAccount(value),
      "Broj računa nije ispravan. Provjerite svih 16 cifara ili cijeli IBAN.",
    );
}

export function optionalSwift() {
  return z
    .string()
    .trim()
    .optional()
    .transform((value) => {
      if (!value || value.length === 0) return null;

      return value.replaceAll(/\s+/g, "").toUpperCase();
    })
    .refine(
      (value) => value === null || /^[A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?$/.test(value),
      "SWIFT/BIC mora imati 8 ili 11 znakova u ispravnom formatu.",
    );
}
