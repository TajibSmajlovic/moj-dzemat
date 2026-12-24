import type { Prisma } from "#generated/prisma/client";

import { storedSettings } from "#app/features/posts/admin/post-signups-persist.server";
import { possibleDuplicates } from "#app/features/posts/admin/signup-duplicates";
import { settingsVersion, signupVersion } from "#app/features/posts/admin/signup-version";
import { eventDays } from "#app/features/posts/post-event";
import { postEventSelect, toPostEvents } from "#app/features/posts/post-events.server";
import { lastDayRefusal, type SignupSettings } from "#app/features/posts/signups/signup";
import type { SubmittedSignup } from "#app/features/posts/signups/signup-schema";
import { toSignupSettings, totalPeople } from "#app/features/posts/signups/signup-state.server";
import { keptSignups, signupSelect } from "#app/features/posts/signups/signups.server";
import { getTodayYmd } from "#app/lib/date";
import { invariantResponse } from "#app/lib/invariant";
import { prisma } from "#app/server/db.server";

export const adminSignupSelect = {
  ...signupSelect,
  createdAt: true,
} satisfies Prisma.EventSignupSelect;

type SelectedSignup = Prisma.EventSignupGetPayload<{ select: typeof adminSignupSelect }>;

export type AdminSignup = Omit<SelectedSignup, "token" | "nameApprovedAt"> & {
  /** An editor entered it for someone who said they are coming. */
  enteredByEditor: boolean;
  nameApproved: boolean;
  possibleDuplicate: boolean;
};

/** By name, as people look for themselves on a printed list. */
export function toAdminSignups(rows: SelectedSignup[]): AdminSignup[] {
  const duplicates = possibleDuplicates(rows);

  return rows
    .map(({ token, nameApprovedAt, ...signup }) => ({
      ...signup,
      enteredByEditor: token === null,
      nameApproved: nameApprovedAt !== null,
      possibleDuplicate: duplicates.has(signup.id),
    }))
    .sort((left, right) => left.name.localeCompare(right.name, "bs"));
}

/** What an open form was based on, as it sent it back. */
type BasedOn = FormDataEntryValue | null;

/** Whether someone else changed the values meanwhile. A repeated submission finds its own. */
function isOutdated(basedOn: BasedOn, { saved, next }: { saved: string; next: string }): boolean {
  return saved !== basedOn && saved !== next;
}

type SettingsResult =
  | { kind: "saved"; turnedOn: boolean }
  | { kind: "refused"; message: string }
  | { kind: "outdated" }
  /** The event has no date yet, or it has passed. */
  | { kind: "not-possible" };

/** Turns the sign-ups on, or changes their rules. */
export async function saveSignupSettings({
  postId,
  settings,
  basedOn,
}: {
  postId: string;
  settings: SignupSettings;
  basedOn: BasedOn;
}): Promise<SettingsResult> {
  return prisma.$transaction(async (tx) => {
    const post = await tx.post.findUnique({
      where: { id: postId, type: "dogadjaj" },
      select: {
        events: { select: postEventSelect },
        signups: { select: { lastDay: true, capacity: true, namesPublic: true } },
      },
    });

    invariantResponse(post, "Događaj nije pronađen.", { status: 404 });

    const days = eventDays(toPostEvents(post.events));
    const today = getTodayYmd();

    if (!days || days.endsOn < today) return { kind: "not-possible" };

    const saved = post.signups && toSignupSettings(post.signups);
    const versions = { saved: settingsVersion(saved), next: settingsVersion(settings) };

    if (isOutdated(basedOn, versions)) return { kind: "outdated" };

    const message = lastDayRefusal({
      lastDay: settings.lastDay,
      endsOn: days.endsOn,
      savedLastDay: saved?.lastDay ?? null,
      today,
    });

    if (message) return { kind: "refused", message };

    const data = storedSettings(settings);

    await tx.postSignups.upsert({
      where: { postId },
      create: { postId, ...data },
      update: data,
    });

    return { kind: "saved", turnedOn: saved === null };
  });
}

/**
   Works only while nobody has signed up, and never deletes the total of a past
   event. Returns whether the sign-ups are off now.
 */
export async function turnOffSignups(postId: string): Promise<boolean> {
  await prisma.postSignups.deleteMany({
    where: { postId, finalPeople: null, entries: { none: {} } },
  });

  return (await prisma.postSignups.findUnique({ where: { postId } })) === null;
}

/** People on the list of an event and how many places it has. */
export type SignupTotal = { people: number; capacity: number | null };

/**
   Enters someone who said they are coming. The deadline and the places do not
   stop an editor. A repeated submission saves one sign-up. Returns `null` when
   the event does not take sign-ups any more.
 */
export async function enterSignup({
  id,
  postId,
  values,
}: {
  id: string | undefined;
  postId: string;
  values: SubmittedSignup;
}): Promise<SignupTotal | null> {
  return prisma.$transaction(async (tx) => {
    const list = await tx.postSignups.findFirst({
      where: { postId, ...keptSignups() },
      select: { namesPublic: true },
    });

    if (!list) return null;

    const data = { ...enteredValues(values, list), postId };

    await (id
      ? tx.eventSignup.upsert({ where: { id }, create: { id, ...data }, update: {} })
      : tx.eventSignup.create({ data }));

    return readTotal(tx, postId);
  });
}

type CorrectionResult = { kind: "saved"; total: SignupTotal } | { kind: "outdated" | "gone" };

/**
   Corrects a sign-up. Only the person decides how the public list names them,
   so an editor changes that only for someone they entered.
 */
export async function correctSignup({
  id,
  postId,
  values,
  basedOn,
}: {
  id: string;
  postId: string;
  values: SubmittedSignup;
  basedOn: BasedOn;
}): Promise<CorrectionResult> {
  return prisma.$transaction(async (tx) => {
    const saved = await tx.eventSignup.findFirst({
      where: { id, postId, list: keptSignups() },
      select: {
        name: true,
        people: true,
        nameDisplay: true,
        token: true,
        list: { select: { namesPublic: true } },
      },
    });

    if (!saved) return { kind: "gone" };

    const { name, people } = values;
    const enteredByEditor = saved.token === null;
    const data =
      enteredByEditor && saved.list.namesPublic
        ? enteredValues(values, saved.list)
        : { name, people };
    const versions = {
      saved: signupVersion({ ...saved, enteredByEditor }),
      next: signupVersion({ ...saved, ...data, enteredByEditor }),
    };

    if (isOutdated(basedOn, versions)) return { kind: "outdated" };

    await tx.eventSignup.update({ where: { id }, data });

    return { kind: "saved", total: await readTotal(tx, postId) };
  });
}

/** Whoever may approve a name enters it, so it needs no approval of its own. */
function enteredValues(
  { name, people, nameDisplay: chosen }: SubmittedSignup,
  { namesPublic }: Pick<SignupSettings, "namesPublic">,
) {
  const nameDisplay = namesPublic ? chosen : "hidden";

  return {
    name,
    people,
    nameDisplay,
    nameApprovedAt: nameDisplay === "full" ? new Date() : null,
  };
}

async function readTotal(tx: Prisma.TransactionClient, postId: string): Promise<SignupTotal> {
  const { entries, capacity } = await tx.postSignups.findUniqueOrThrow({
    where: { postId },
    select: { capacity: true, entries: { select: { people: true } } },
  });

  return { people: totalPeople(entries), capacity };
}

export async function deleteSignup({ id, postId }: { id: string; postId: string }) {
  await prisma.eventSignup.deleteMany({ where: { id, postId } });
}

/** A full name that an editor has not decided about yet. Until then the list shows initials. */
export const awaitingApproval = {
  nameDisplay: "full",
  nameApprovedAt: null,
} satisfies Prisma.EventSignupWhereInput;

/**
   Lets the public list show full names: one, or everyone waiting. A name
   changed after the editor opened the page waits until they have seen it.
   Returns whether all of them are approved now, also when someone else did it.
 */
export async function approveNames({
  id,
  postId,
  seenAt,
}: {
  /** Everyone waiting when left out. */
  id?: string;
  postId: string;
  seenAt: Date;
}): Promise<boolean> {
  await prisma.eventSignup.updateMany({
    where: { id, postId, ...awaitingApproval, updatedAt: { lte: seenAt } },
    data: { nameApprovedAt: new Date() },
  });

  const names = await prisma.eventSignup.findMany({
    where: { id, postId, nameDisplay: "full" },
    select: { nameApprovedAt: true },
  });

  return names.length > 0 && names.every(({ nameApprovedAt }) => nameApprovedAt !== null);
}

/** "initials" refuses a full name, "hidden" takes the person off the public list. */
export async function limitName({
  id,
  postId,
  nameDisplay,
}: {
  id: string;
  postId: string;
  nameDisplay: "initials" | "hidden";
}) {
  await prisma.eventSignup.updateMany({
    where: { id, postId, nameDisplay: { not: "hidden" } },
    data: { nameDisplay, nameApprovedAt: null },
  });
}

/**
   Closing works before the last day, and opening again never changes that day.
   Returns whether the event still takes sign-ups at all.
 */
export async function setSignupsClosed({
  postId,
  closed,
}: {
  postId: string;
  closed: boolean;
}): Promise<boolean> {
  const { count } = await prisma.postSignups.updateMany({
    where: { postId, ...keptSignups() },
    data: { closedAt: closed ? new Date() : null },
  });

  return count > 0;
}
