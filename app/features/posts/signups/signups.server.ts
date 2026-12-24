import type { Prisma } from "#generated/prisma/client";
import { randomBytes } from "node:crypto";

import { datesAndSignupsSelect } from "#app/features/posts/post-events.server";
import {
  changesShownName,
  lastDeletedEventDay,
  peopleRefusal,
  shownName,
  type SignupSettings,
} from "#app/features/posts/signups/signup";
import type { SubmittedSignup } from "#app/features/posts/signups/signup-schema";
import { toEventSignups, totalPeople } from "#app/features/posts/signups/signup-state.server";
import { siteDayOf, storedDay } from "#app/lib/date";
import { prisma } from "#app/server/db.server";

export const signupSelect = {
  id: true,
  token: true,
  name: true,
  people: true,
  nameDisplay: true,
  nameApprovedAt: true,
} satisfies Prisma.EventSignupSelect;

export type OwnSignup = Prisma.EventSignupGetPayload<{ select: typeof signupSelect }>;

/** A published post with everything the public sign-up page needs. */
export async function getSignupPost(postId: string) {
  return prisma.post.findFirst({
    where: { id: postId, status: "published" },
    select: {
      id: true,
      slug: true,
      title: true,
      updatedAt: true,
      images: {
        orderBy: { position: "asc" },
        take: 1,
        select: { id: true, altText: true, width: true, height: true },
      },
      ...datesAndSignupsSelect,
    },
  });
}

export async function getOwnSignups(postId: string, tokens: string[]): Promise<OwnSignup[]> {
  if (tokens.length === 0) return [];

  return prisma.eventSignup.findMany({
    where: { postId, token: { in: tokens }, list: keptSignups() },
    orderBy: { createdAt: "asc" },
    select: signupSelect,
  });
}

/** Someone on the public list, as everyone sees them. */
export type Attendee = {
  /** Initials for everyone whose full name is not approved. */
  name: string;
  people: number;
};

/**
   The public list by name. A full name never leaves here for initials, and the
   id never leaves here at all: with it, `addSignup` returns a saved sign-up.
 */
export async function getAttendees(postId: string): Promise<Attendee[]> {
  const signups = await prisma.eventSignup.findMany({
    where: { postId, nameDisplay: { not: "hidden" } },
    select: { name: true, people: true, nameDisplay: true, nameApprovedAt: true },
  });

  return signups
    .flatMap(({ people, nameApprovedAt, ...signup }) => {
      const name = shownName({ ...signup, nameApproved: nameApprovedAt !== null });

      return name === null ? [] : { name, people };
    })
    .sort((left, right) => left.name.localeCompare(right.name, "bs"));
}

export type SaveSignupResult =
  | { kind: "saved"; signup: OwnSignup }
  | { kind: "refused"; message: string }
  /** Too late: the page shows why. */
  | { kind: "not-open" }
  | { kind: "missing" };

/**
   Saves a new sign-up. Checking the places and saving share a transaction, so
   two people cannot take the same last place. A repeated submission returns
   the sign-up it saved the first time.
 */
export async function addSignup({
  id,
  postId,
  values,
}: {
  id: string | undefined;
  postId: string;
  values: SubmittedSignup;
}): Promise<SaveSignupResult> {
  return prisma.$transaction(async (tx) => {
    const signups = await readSignups(tx, postId);

    if (!signups) return { kind: "missing" };

    const saved = id
      ? await tx.eventSignup.findUnique({
          where: { id },
          select: { ...signupSelect, postId: true },
        })
      : null;

    if (saved && isRepeated(saved, { postId, values })) {
      return {
        kind: "saved",
        signup: await updateSignup(tx, { saved, values, settings: signups.settings }),
      };
    }

    if (signups.state.kind !== "open") return { kind: "not-open" };

    const message = peopleRefusal(signups.state, values.people);

    if (message) return { kind: "refused", message };

    const signup = await tx.eventSignup.create({
      data: {
        id: saved ? undefined : id,
        postId,
        token: randomBytes(24).toString("base64url"),
        name: values.name,
        people: values.people,
        nameDisplay: signups.settings.namesPublic ? values.nameDisplay : "hidden",
      },
      select: signupSelect,
    });

    return { kind: "saved", signup };
  });
}

/** Someone who went back and typed another name or number wants a second sign-up. */
function isRepeated(
  saved: OwnSignup & { postId: string },
  { postId, values }: { postId: string; values: SubmittedSignup },
): boolean {
  return (
    saved.token !== null &&
    saved.postId === postId &&
    saved.name === values.name &&
    saved.people === values.people
  );
}

/** Changes one of the visitor's own sign-ups. Their tokens decide which ones those are. */
export async function changeSignup({
  id,
  postId,
  tokens,
  values,
}: {
  id: string;
  postId: string;
  tokens: string[];
  values: SubmittedSignup;
}): Promise<SaveSignupResult> {
  return prisma.$transaction(async (tx) => {
    const saved = await tx.eventSignup.findFirst({
      where: { id, postId, token: { in: tokens } },
      select: signupSelect,
    });
    const signups = saved && (await readSignups(tx, postId));

    if (!signups) return { kind: "missing" };

    const { state, settings } = signups;

    if (state.kind === "finished") return { kind: "not-open" };

    const message = peopleRefusal(state, values.people, saved.people);

    if (message) return { kind: "refused", message };

    return { kind: "saved", signup: await updateSignup(tx, { saved, values, settings }) };
  });
}

/** Without a public list the form does not ask about it, so the earlier choice stays. */
async function updateSignup(
  tx: Prisma.TransactionClient,
  {
    saved,
    values: { name, people, ...values },
    settings,
  }: { saved: OwnSignup; values: SubmittedSignup; settings: SignupSettings },
): Promise<OwnSignup> {
  const nameDisplay = settings.namesPublic ? values.nameDisplay : saved.nameDisplay;

  return tx.eventSignup.update({
    where: { id: saved.id },
    data: {
      name,
      people,
      nameDisplay,
      ...(changesShownName(saved, { name, nameDisplay }) && { nameApprovedAt: null }),
    },
    select: signupSelect,
  });
}

/** Deletes the visitor's sign-up. One that is already gone is also what they wanted. */
export async function cancelSignup({
  id,
  postId,
  tokens,
}: {
  id: string;
  postId: string;
  tokens: string[];
}): Promise<void> {
  await prisma.eventSignup.deleteMany({ where: { id, postId, token: { in: tokens } } });
}

/** The post a secret link belongs to, or `null` when its sign-up no longer exists. */
export async function findSignupPostId(token: string): Promise<string | null> {
  const signup = await prisma.eventSignup.findFirst({
    where: { token, list: keptSignups() },
    select: { postId: true },
  });

  return signup?.postId ?? null;
}

/**
   Deletes the sign-ups of events whose seven days have passed and keeps only
   how many people there were. A repeated run finds nothing left to count.
 */
export async function deleteOldSignups(now: Date): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const lists = await tx.postSignups.findMany({
      where: { ...endedSignups(now), entries: { some: {} } },
      select: { postId: true, entries: { select: { people: true } } },
    });

    for (const { postId, entries } of lists) {
      await tx.postSignups.update({
        where: { postId },
        data: { finalPeople: totalPeople(entries), entries: { deleteMany: {} } },
      });
    }

    return lists.reduce((sum, { entries }) => sum + entries.length, 0);
  });
}

async function readSignups(tx: Prisma.TransactionClient, postId: string) {
  const post = await tx.post.findFirst({
    where: { id: postId, status: "published" },
    select: datesAndSignupsSelect,
  });

  return post && toEventSignups(post);
}

/** Sign-ups that still exist for people, also when the cleanup has not run yet. */
export function keptSignups() {
  return { NOT: endedSignups(new Date()) } satisfies Prisma.PostSignupsWhereInput;
}

/** An event without a date has not ended, so it keeps its sign-ups until it gets one. */
function endedSignups(now: Date) {
  const lastDeletedDay = lastDeletedEventDay(siteDayOf(now));

  return {
    post: { events: { some: {}, every: { day: { lte: storedDay(lastDeletedDay) } } } },
  } satisfies Prisma.PostSignupsWhereInput;
}
