import { z } from "zod";

import { addDaysToYmd, dateToYmd, getTodayYmd, isValidYmd, ymdToUtcDate } from "#app/lib/date";

/**
   An optional last day for something an editor puts on show, such as a
   featured post. The whole day counts, in the site timezone. It is stored
   as UTC midnight of that day, and `null` means no limit.
 */

/** Submitted for no limit, so a blank date is an error and never removes the limit. */
const NO_LIMIT = "none";

export function hasEnded(lastDay: Date | null): boolean {
  return lastDay !== null && dateToYmd(lastDay) < getTodayYmd();
}

/** Parses what `EndDateField` submits. */
export const EndDateSchema = z
  .string({ error: "Odaberite posljednji dan." })
  .refine((value) => value === NO_LIMIT || isValidYmd(value), {
    error: "Unesite ispravan datum.",
    abort: true,
  })
  .refine((value) => value === NO_LIMIT || value >= getTodayYmd(), {
    error: "Odaberite današnji ili kasniji datum.",
  })
  .transform((value) => (value === NO_LIMIT ? null : ymdToUtcDate(value)));

const PRESET_DAYS = { "7": 7, "30": 30 } as const;

type EndDatePreset = keyof typeof PRESET_DAYS;

export const END_DATE_OPTIONS = ["7", "30", "date", NO_LIMIT] as const;
export type EndDateOption = (typeof END_DATE_OPTIONS)[number];

export function isEndDateOption(value: string): value is EndDateOption {
  return (END_DATE_OPTIONS as readonly string[]).includes(value);
}

/** `day` always holds the last day shown to the editor, whichever option set it. */
export type EndDateChoice = { option: EndDateOption; day: string };

export function presetEndDate(preset: EndDatePreset): EndDateChoice {
  return { option: preset, day: addDaysToYmd(getTodayYmd(), PRESET_DAYS[preset]) };
}

/** A saved last day opens as a date, so saving the form again does not extend it. */
export function savedEndDate(lastDay: Date | null): EndDateChoice {
  return lastDay
    ? { option: "date", day: dateToYmd(lastDay) }
    : { option: NO_LIMIT, day: presetEndDate("30").day };
}

export function changeEndDateOption(choice: EndDateChoice, option: EndDateOption): EndDateChoice {
  return option === "7" || option === "30" ? presetEndDate(option) : { ...choice, option };
}

export function endDateFormValue({ option, day }: EndDateChoice): string {
  return option === NO_LIMIT ? NO_LIMIT : day;
}
