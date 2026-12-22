/**
   Bosnian bank account rules shared by every form and page that takes or
   shows an account. A normalized account is either a 16-digit domestic
   transaction account or an IBAN without spaces.
 */

const DOMESTIC_ACCOUNT_RE = /^\d{16}$/;
const IBAN_RE = /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/;
const BOSNIAN_IBAN_LENGTH = 20;

/**
   A valid domestic number leaves remainder 1, which makes the IBAN check
   digits of every Bosnian account 39.
 */
const BOSNIAN_IBAN_PREFIX = "BA39";

/** An account typed into text, with or without the usual separators. */
const ACCOUNT_IN_TEXT_RE = /\bBA\d{2}(?:[\s./-]?\d){16}\b|\b\d(?:[\s./-]?\d){15}\b/i;

export function normalizeBankAccount(value: string): string {
  return value.replaceAll(/[\s./-]+/g, "").toUpperCase();
}

function remainder97(digits: string): number {
  let remainder = 0;

  for (const digit of digits) remainder = (remainder * 10 + Number(digit)) % 97;

  return remainder;
}

function isValidIban(value: string): boolean {
  if (!IBAN_RE.test(value)) return false;
  if (value.startsWith("BA") && value.length !== BOSNIAN_IBAN_LENGTH) return false;

  const digits = `${value.slice(4)}${value.slice(0, 4)}`.replaceAll(/[A-Z]/g, (letter) =>
    String(letter.codePointAt(0)! - 55),
  );

  return remainder97(digits) === 1;
}

/** ISO 7064 MOD 97-10, the control digits printed at the end of the account. */
export function isValidDomesticAccount(value: string): boolean {
  return DOMESTIC_ACCOUNT_RE.test(value) && remainder97(value) === 1;
}

export function isValidBankAccount(value: string): boolean {
  return isValidDomesticAccount(value) || isValidIban(value);
}

/** The IBAN of a valid account; an IBAN stays as it is. */
export function toIban(account: string): string {
  return DOMESTIC_ACCOUNT_RE.test(account) ? `${BOSNIAN_IBAN_PREFIX}${account}` : account;
}

/** The number a domestic payment slip asks for; a foreign IBAN stays as it is. */
export function toDomesticAccount(account: string): string {
  return account.startsWith("BA") ? account.slice(4) : account;
}

export function formatBankAccount(account: string): string {
  if (!/^[A-Z0-9]+$/.test(account)) return account;

  return account.replaceAll(/(.{4})/g, "$1 ").trim();
}

export function bankAccountLabel(account: string): string {
  return /^[A-Z]{2}\d{2}/.test(account) ? "IBAN" : "Broj računa";
}

export function mentionsBankAccount(text: string): boolean {
  return ACCOUNT_IN_TEXT_RE.test(text);
}
