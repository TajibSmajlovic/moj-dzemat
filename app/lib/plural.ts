type CountForms = {
  /** 1, 21, 31, but not 11. */
  one: string;
  /** 2–4, 22–24, but not 12–14. */
  few: string;
  /** Everything else. */
  other: string;
};

/**
   The noun form Bosnian needs beside a count: "osoba" for 1, "osobe" for 3,
   "osoba" for 11. Written out because browsers may lack the Bosnian plural data
   that `Intl.PluralRules` needs, and the page must match the server's.
 */
export function nounFor(count: number, { one, few, other }: CountForms): string {
  const lastTwo = count % 100;
  const last = lastTwo >= 11 && lastTwo <= 14 ? 0 : count % 10;

  return last === 1 ? one : last >= 2 && last <= 4 ? few : other;
}

/** "1 osoba", "3 osobe", "11 osoba" */
export function countLabel(count: number, forms: CountForms): string {
  return `${count} ${nounFor(count, forms)}`;
}
