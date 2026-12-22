import { z } from "zod";

import { formatAmount, formatKm, MAX_AMOUNT, parseKm } from "#app/features/projects/project-money";
import {
  PHASE_STATUSES,
  PROJECT_FUNDRAISING,
  PROJECT_STATUSES,
} from "#app/features/projects/project-status";
import { toDomesticAccount, toIban } from "#app/lib/bank-account";
import { getTodayYmd, isValidYmd, ymdToUtcDate } from "#app/lib/date";
import {
  checkbox,
  optionalBankAccount,
  optionalPhone,
  optionalSwift,
  optionalText,
  PHONE_MAX,
  requiredString,
} from "#app/lib/form-schema";

export const NAME_MAX = 120;
export const SUMMARY_MAX = 200;
const BODY_MAX = 50_000;

export const PHASE_NAME_MAX = 120;
export const PHASE_DESCRIPTION_MAX = 500;
export const PAYMENT_TEXT_MAX = 200;
export const INSTRUCTIONS_MAX = 500;
export const MAX_PROJECT_IMAGES = 10;

/** A calendar day from a date input, stored as UTC midnight. */
const optionalDay = z
  .string()
  .trim()
  .optional()
  .refine((value) => !value || isValidYmd(value), "Unesite ispravan datum.")
  .transform((value) => (value ? ymdToUtcDate(value) : null));

function isFuture(day: Date): boolean {
  const today = ymdToUtcDate(getTodayYmd());

  return today !== null && day > today;
}

/** `complete` is required for anything visitors can see or have already seen. */
export function projectBasicsSchema({ complete }: { complete: boolean }) {
  return z
    .object({
      name: requiredString("Naziv je obavezan.")
        .min(3, "Naziv mora imati najmanje 3 znaka.")
        .max(NAME_MAX, `Naziv može imati najviše ${NAME_MAX} znakova.`),
      summary: z
        .string()
        .trim()
        .max(SUMMARY_MAX, `Kratak opis može imati najviše ${SUMMARY_MAX} znakova.`)
        .default(""),
      body: z
        .string()
        .max(BODY_MAX, "Opis projekta može imati najviše 50.000 znakova.")
        .default(""),
      status: z.enum(PROJECT_STATUSES, { error: "Odaberite status." }),
      startsOn: optionalDay,
      plannedEndOn: optionalDay,
    })
    .superRefine(({ summary, body, startsOn, plannedEndOn }, context) => {
      if (startsOn && plannedEndOn && plannedEndOn < startsOn) {
        context.addIssue({
          code: "custom",
          path: ["plannedEndOn"],
          message: "Planirani završetak ne može biti prije početka.",
        });
      }

      if (!complete) return;

      if (!summary) {
        context.addIssue({
          code: "custom",
          path: ["summary"],
          message: "Kratak opis je obavezan za objavljivanje.",
        });
      }

      if (isBlankHtml(body)) {
        context.addIssue({
          code: "custom",
          path: ["body"],
          message: "Opis projekta je obavezan za objavljivanje.",
        });
      }
    });
}

export type ProjectBasics = z.infer<ReturnType<typeof projectBasicsSchema>>;

/** The rich editor's empty value is `<p></p>`. */
export function isBlankHtml(html: string): boolean {
  return html.replaceAll(/<[^>]*>|&nbsp;/g, "").trim() === "";
}

export const ProjectPhaseSchema = z
  .object({
    name: requiredString("Naziv faze je obavezan.").max(
      PHASE_NAME_MAX,
      `Naziv faze može imati najviše ${PHASE_NAME_MAX} znakova.`,
    ),
    description: optionalText(
      PHASE_DESCRIPTION_MAX,
      `Opis faze može imati najviše ${PHASE_DESCRIPTION_MAX} znakova.`,
    ),
    status: z.enum(PHASE_STATUSES, { error: "Odaberite status faze." }),
    endsOn: optionalDay,
  })
  .refine(({ status, endsOn }) => status !== "completed" || !endsOn || !isFuture(endsOn), {
    path: ["endsOn"],
    error: "Završena faza ne može imati datum u budućnosti.",
  });

export type ProjectPhaseValues = z.infer<typeof ProjectPhaseSchema>;

const optionalAmount = z
  .string()
  .trim()
  .optional()
  .transform((value, context) => {
    if (!value) return null;

    const amount = parseKm(value);

    if (amount !== null && amount <= MAX_AMOUNT) return amount;

    context.addIssue({
      code: "custom",
      message:
        amount === null
          ? "Unesite iznos u KM, npr. 12.500 ili 12.500,50."
          : `Najveći iznos je ${formatKm(MAX_AMOUNT)}.`,
    });

    return z.NEVER;
  });

/**
   A new confirmed total or goal. The browser and the server compare it with
   the current total by the same rule.
 */
export function fundingSchema(currentRaised: number | null) {
  return z
    .object({
      raised: optionalAmount,
      asOf: optionalDay,
      goal: optionalAmount,
      confirmDecrease: checkbox,
    })
    .superRefine(({ raised, asOf, goal, confirmDecrease }, context) => {
      if (raised !== null && !asOf) {
        context.addIssue({
          code: "custom",
          path: ["asOf"],
          message: "Unesite dan na koji je iznos potvrđen.",
        });
      }

      if (raised !== null && asOf && isFuture(asOf)) {
        context.addIssue({
          code: "custom",
          path: ["asOf"],
          message: "Datum stanja ne može biti u budućnosti.",
        });
      }

      if (goal === 0) {
        context.addIssue({
          code: "custom",
          path: ["goal"],
          message: "Cilj mora biti veći od nule. Ostavite prazno ako nema cilja.",
        });
      }

      if (!confirmDecrease && isDecrease(currentRaised, raised)) {
        context.addIssue({
          code: "custom",
          path: ["confirmDecrease"],
          message: `Novi iznos je manji od trenutnog (${formatAmount(currentRaised ?? 0)} KM). Potvrdite da je ispravan.`,
        });
      }
    })
    .transform(({ raised, asOf, goal }) => ({
      raised,
      asOf: raised === null ? null : asOf,
      goal,
    }));
}

/** Removing a confirmed total counts as lowering it. */
export function isDecrease(current: number | null, next: number | null): boolean {
  return current !== null && (next === null || next < current);
}

const paymentText = (label: string) =>
  optionalText(PAYMENT_TEXT_MAX, `${label} može imati najviše ${PAYMENT_TEXT_MAX} znakova.`);

const ContributionSettingsSchema = z.object({
  accountSource: z.enum(["community", "dedicated"], { error: "Odaberite račun." }),

  domesticEnabled: checkbox,
  domesticRecipient: paymentText("Naziv primaoca"),
  domesticAccount: optionalBankAccount().transform((value) => value && toDomesticAccount(value)),
  domesticBank: paymentText("Naziv banke"),
  domesticPurpose: paymentText("Svrha uplate"),

  foreignEnabled: checkbox,
  foreignRecipient: paymentText("Naziv primaoca"),
  foreignRecipientAddress: paymentText("Adresa primaoca"),
  foreignIban: optionalBankAccount().transform((value) => value && toIban(value)),
  foreignSwift: optionalSwift(),
  foreignBank: paymentText("Naziv banke"),
  foreignBankAddress: paymentText("Adresa banke"),
  foreignPurpose: paymentText("Svrha uplate"),

  personalEnabled: checkbox,
  personalContact: paymentText("Ime kontakt osobe"),
  personalPhone: optionalPhone(
    `Telefon može imati najviše ${PHONE_MAX} znakova.`,
    "Unesite ispravan broj telefona.",
  ),
  personalInstructions: optionalText(
    INSTRUCTIONS_MAX,
    `Uputa može imati najviše ${INSTRUCTIONS_MAX} znakova.`,
  ),
});

export type ContributionSettings = z.infer<typeof ContributionSettingsSchema>;

type SettingName = keyof ContributionSettings;

/** What an enabled method cannot do without. Bank details come from the chosen account. */
const REQUIRED_WITH_DEDICATED_ACCOUNT = {
  domesticRecipient: "Unesite naziv primaoca.",
  domesticAccount: "Unesite broj računa.",
  foreignRecipient: "Unesite naziv primaoca.",
  foreignIban: "Unesite IBAN.",
  foreignSwift: "Unesite SWIFT/BIC banke.",
  foreignBank: "Unesite naziv banke.",
} satisfies Partial<Record<SettingName, string>>;

const REQUIRED_ALWAYS = {
  foreignRecipientAddress: "Unesite adresu primaoca. Strane banke je traže za uplatu.",
  personalContact: "Unesite ime kontakt osobe.",
  personalPhone: "Unesite broj telefona.",
} satisfies Partial<Record<SettingName, string>>;

function isEnabled(settings: ContributionSettings, name: string): boolean {
  if (name.startsWith("domestic")) return settings.domesticEnabled;
  if (name.startsWith("foreign")) return settings.foreignEnabled;

  return settings.personalEnabled;
}

/** Whether visitors who saved the old details would now be paying a different account. */
export function changesAccount(
  saved: ContributionSettings | null,
  next: Pick<ContributionSettings, "accountSource" | "domesticAccount" | "foreignIban">,
): boolean {
  if (!saved) return false;
  if (saved.accountSource !== next.accountSource) return true;
  if (saved.accountSource === "community") return false;

  return (
    (saved.domesticAccount !== null && saved.domesticAccount !== next.domesticAccount) ||
    (saved.foreignIban !== null && saved.foreignIban !== next.foreignIban)
  );
}

export function contributionsSchema(saved: ContributionSettings | null) {
  return ContributionSettingsSchema.extend({
    fundraising: z.enum(PROJECT_FUNDRAISING, { error: "Odaberite status prikupljanja." }),
    confirmAccountChange: checkbox,
  }).superRefine((values, context) => {
    const required: Partial<Record<SettingName, string>> = {
      ...REQUIRED_ALWAYS,
      ...(values.accountSource === "dedicated" && REQUIRED_WITH_DEDICATED_ACCOUNT),
    };

    for (const [name, message] of Object.entries(required)) {
      if (isEnabled(values, name) && values[name as SettingName] === null) {
        context.addIssue({ code: "custom", path: [name], message });
      }
    }

    if (changesAccount(saved, values) && !values.confirmAccountChange) {
      context.addIssue({
        code: "custom",
        path: ["confirmAccountChange"],
        message: "Mijenjate račun za uplate. Provjerite broj i potvrdite izmjenu.",
      });
    }
  });
}
