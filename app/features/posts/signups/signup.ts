import type { SignupNameDisplay } from "#generated/prisma/client";

import type { EventDays } from "#app/features/posts/post-event";
import { addDaysToYmd, daysBetween, formatYmdWithWeekday } from "#app/lib/date";
import { countLabel } from "#app/lib/plural";

/**
   The rules for "Dolazim": who can still sign up for an event, with how many
   people, and which names the public sees. One sign-up covers the whole event,
   also when it has several days. Days are Sarajevo calendar days as "YYYY-MM-DD".
 */

/** The most people a visitor brings with one sign-up. Editors can enter more. */
const MAX_PEOPLE_PER_SIGNUP = 10;

/** The privacy note on the sign-up page states this number. */
export const SIGNUP_RETENTION_DAYS = 7;

/** How someone on the public list is named. */
export const LISTED_AS = ["initials", "full"] as const satisfies readonly SignupNameDisplay[];

/** What an editor chooses. An event without it takes no sign-ups. */
export type SignupSettings = {
  /** Visitors can sign up through the end of this day. */
  lastDay: string;
  /** `null` when there is room for everyone. */
  capacity: number | null;
  /** Whether the page lists the names of those who agreed. */
  namesPublic: boolean;
};

export type SignupState =
  | { kind: "open"; placesLeft: number | null }
  | { kind: "full" }
  | { kind: "closed" }
  | { kind: "finished" };

export const SIGNUP_STATE_LABEL = {
  open: "Prijave su otvorene",
  full: "Mjesta su popunjena",
  closed: "Prijave su zatvorene",
  finished: "Događaj je završen",
} as const satisfies Record<SignupState["kind"], string>;

export function signupState({
  endsOn,
  settings: { lastDay, capacity },
  closedByEditor,
  people,
  today,
}: {
  /** The last day of the event, or `null` while it has no date. */
  endsOn: string | null;
  settings: SignupSettings;
  closedByEditor: boolean;
  /** Everyone signed up so far. */
  people: number;
  today: string;
}): SignupState {
  if (endsOn !== null && endsOn < today) return { kind: "finished" };
  if (endsOn === null || closedByEditor || lastDay < today) return { kind: "closed" };
  if (capacity === null) return { kind: "open", placesLeft: null };

  return people >= capacity ? { kind: "full" } : { kind: "open", placesLeft: capacity - people };
}

/**
   The most people one sign-up can have now. A saved sign-up always keeps the
   number it has, so its name can be corrected after the places run out.
 */
export function mostPeople(state: SignupState, current = 0): number {
  if (state.kind !== "open") return current;

  const places = state.placesLeft === null ? Infinity : state.placesLeft + current;

  return Math.max(current, Math.min(MAX_PEOPLE_PER_SIGNUP, places));
}

/** Why a visitor cannot bring this many people, or `null` when they can. */
export function peopleRefusal(state: SignupState, people: number, current = 0): string | null {
  const most = mostPeople(state, current);

  if (people <= most) return null;

  const limit = `Broj može biti najviše ${most}. Za više osoba javite se odboru.`;

  if (state.kind === "closed" || state.kind === "finished") return `Prijave su zatvorene. ${limit}`;

  return most < MAX_PEOPLE_PER_SIGNUP ? `Nema dovoljno slobodnih mjesta. ${limit}` : limit;
}

/** "Prijave traju do: petak, 1. januar 2027." */
export function lastDayLabel(lastDay: string): string {
  return `Prijave traju do: ${formatYmdWithWeekday(lastDay)}`;
}

/** The day before the event starts, or today when that has passed. Never after the event. */
export function defaultLastDay({ startsOn, endsOn }: EventDays, today: string): string {
  const dayBefore = addDaysToYmd(startsOn, -1);

  if (!dayBefore || dayBefore >= today) return dayBefore;

  return endsOn < today ? endsOn : today;
}

/**
   The last day for sign-ups after the event moves. It stays as many days before
   the start as the editor chose. Moving the event closer does not end sign-ups
   that were still open.
 */
export function movedLastDay({
  lastDay,
  from,
  to,
  today,
}: {
  lastDay: string;
  /** `null` when the event had no date until now. */
  from: EventDays | null;
  to: EventDays;
  today: string;
}): string {
  if (from === null) return defaultLastDay(to, today);

  const moved = addDaysToYmd(lastDay, daysBetween(from.startsOn, to.startsOn));
  const stillOpen = lastDay >= today && moved < today ? today : moved;

  return stillOpen > to.endsOn ? to.endsOn : stillOpen;
}

/** Why sign-ups cannot run until `lastDay`, or `null` when they can. */
export function lastDayRefusal({
  lastDay,
  endsOn,
  savedLastDay,
  today,
}: {
  lastDay: string;
  endsOn: string;
  /** The stored one, which can be in the past without blocking the other settings. */
  savedLastDay: string | null;
  today: string;
}): string | null {
  if (lastDay > endsOn) return "Prijave mogu trajati najduže do posljednjeg dana događaja.";

  return lastDay !== savedLastDay && lastDay < today ? "Datum je prošao. Provjerite godinu." : null;
}

/** The first day on which the sign-ups for an event no longer exist. */
export function signupsDeletedOn(endsOn: string): string {
  return addDaysToYmd(endsOn, SIGNUP_RETENTION_DAYS);
}

/** The last event day whose sign-ups are deleted by today. */
export function lastDeletedEventDay(today: string): string {
  return addDaysToYmd(today, -SIGNUP_RETENTION_DAYS);
}

type NamedSignup = { name: string; nameDisplay: SignupNameDisplay };
type ListedSignup = NamedSignup & { nameApproved: boolean };

/** Whether a change to the sign-up needs a new approval before the full name is public. */
export function changesShownName(saved: NamedSignup, next: NamedSignup): boolean {
  return saved.name !== next.name || saved.nameDisplay !== next.nameDisplay;
}

/** Someone wants their full name on the public list and an editor has not decided yet. */
export function awaitsApproval({ nameDisplay, nameApproved }: ListedSignup): boolean {
  return nameDisplay === "full" && !nameApproved;
}

/** What the public sees for this person, or `null` when they are not on the list. */
export function shownName(signup: ListedSignup): string | null {
  if (signup.nameDisplay === "hidden") return null;

  return signup.nameDisplay === "initials" || awaitsApproval(signup)
    ? initialsOf(signup.name)
    : signup.name;
}

/** "A. H. + 2" for someone who brings two more people. */
export function withCompany(name: string, people: number): string {
  return people > 1 ? `${name} + ${people - 1}` : name;
}

/** One letter in Bosnian, although each is typed with two. */
const DIGRAPHS = new Set(["DŽ", "LJ", "NJ"]);

/** "Ahmed Hodžić" -> "A. H.", "Džemila Begić Ljubović" -> "Dž. Lj." */
export function initialsOf(name: string): string {
  const words = name
    .split(/\s+/)
    .map((word) => word.replace(/^\P{L}+/u, ""))
    .filter(Boolean);
  const firstAndLast = words.length > 1 ? [words.at(0), words.at(-1)] : words;

  return firstAndLast.map((word = "") => `${initialOf(word)}.`).join(" ");
}

function initialOf(word: string): string {
  const [first = "", second = ""] = word.normalize("NFKC");

  return DIGRAPHS.has((first + second).toUpperCase())
    ? first.toUpperCase() + second.toLowerCase()
    : first.toUpperCase();
}

export const PEOPLE = { one: "osoba", few: "osobe", other: "osoba" };

/** "1 osoba", "3 osobe", "47 osoba" */
export function peopleLabel(count: number): string {
  return countLabel(count, PEOPLE);
}

const PLACES = { one: "mjesto", few: "mjesta", other: "mjesta" };

/** "Još 4 mjesta", or `null` when nobody can sign up or there is room for everyone. */
export function placesLeftLabel(state: SignupState): string | null {
  return state.kind === "open" && state.placesLeft !== null
    ? `Još ${countLabel(state.placesLeft, PLACES)}`
    : null;
}
