import type { PostSignups, Prisma } from "#generated/prisma/client";

import { eventDays } from "#app/features/posts/post-event";
import {
  signupState,
  type SignupSettings,
  type SignupState,
} from "#app/features/posts/signups/signup";
import { dateToYmd, getTodayYmd } from "#app/lib/date";

export const postSignupsSelect = {
  lastDay: true,
  capacity: true,
  namesPublic: true,
  closedAt: true,
  finalPeople: true,
  entries: { select: { people: true } },
} satisfies Prisma.PostSignupsSelect;

type StoredEvent = {
  events: { day: Date }[];
  signups: Prisma.PostSignupsGetPayload<{ select: typeof postSignupsSelect }> | null;
};

export type EventSignups = {
  settings: SignupSettings;
  state: SignupState;
  closedByEditor: boolean;
  /** Everyone signed up so far, or in total once their names are deleted. */
  people: number;
  /** The last day of the event, or `null` while it has no date. */
  endsOn: string | null;
};

/** `null` when the event takes no sign-ups. */
export function toEventSignups({ events, signups: row }: StoredEvent): EventSignups | null {
  if (!row) return null;

  const days = eventDays(events.map(({ day }) => ({ day: dateToYmd(day) })));
  const endsOn = days?.endsOn ?? null;

  const settings = toSignupSettings(row);
  const closedByEditor = row.closedAt !== null;
  const people = row.finalPeople ?? totalPeople(row.entries);
  const state = signupState({
    endsOn,
    settings,
    closedByEditor,
    people,
    today: getTodayYmd(),
  });

  return { settings, state, closedByEditor, people, endsOn };
}

export function toSignupSettings({
  lastDay,
  capacity,
  namesPublic,
}: Pick<PostSignups, "lastDay" | "capacity" | "namesPublic">): SignupSettings {
  return { lastDay: dateToYmd(lastDay), capacity, namesPublic };
}

export function totalPeople(entries: { people: number }[]): number {
  return entries.reduce((sum, { people }) => sum + people, 0);
}
