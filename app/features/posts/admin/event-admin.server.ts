import type { Prisma } from "#generated/prisma/client";

import {
  adminSignupSelect,
  awaitingApproval,
  toAdminSignups,
  type AdminSignup,
  type SignupTotal,
} from "#app/features/posts/admin/signup-admin.server";
import type { PostEvent } from "#app/features/posts/post-event";
import { datesAndSignupsSelect, toPostEvents } from "#app/features/posts/post-events.server";
import type { PostStatusValue } from "#app/features/posts/post-status";
import { signupsDeletedOn } from "#app/features/posts/signups/signup";
import {
  postSignupsSelect,
  toEventSignups,
  type EventSignups,
} from "#app/features/posts/signups/signup-state.server";
import { getTodayYmd, storedDay } from "#app/lib/date";
import { prisma } from "#app/server/db.server";

export type AdminEvent = {
  id: string;
  slug: string;
  title: string;
  status: PostStatusValue;
  notifyOnPublish: boolean;
  /** In the order they take place. Empty while the event is a draft without a date. */
  dates: PostEvent[];
  /** `null` when the event takes no sign-ups. */
  signups: AdminEventSignups | null;
};

export type AdminEventSignups = EventSignups & {
  entries: AdminSignup[];
  /** The names are gone from this day on. `null` while the event has no date. */
  deletedOn: string | null;
  namesDeleted: boolean;
};

/** `null` when there is no such event. Other types of posts have no page like this. */
export async function getAdminEvent(id: string): Promise<AdminEvent | null> {
  const post = await prisma.post.findUnique({
    where: { id, type: "dogadjaj" },
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      notifyOnPublish: true,
      ...datesAndSignupsSelect,
      signups: { select: { ...postSignupsSelect, entries: { select: adminSignupSelect } } },
    },
  });

  if (!post) return null;

  const { events, signups: row, ...event } = post;
  const signups = toEventSignups(post);
  const deletedOn = signups?.endsOn ? signupsDeletedOn(signups.endsOn) : null;
  // The cleanup runs once an hour, but the names are gone for everyone at midnight.
  const namesDeleted = deletedOn !== null && deletedOn <= getTodayYmd();

  return {
    ...event,
    dates: toPostEvents(events),
    signups: signups && {
      ...signups,
      deletedOn,
      namesDeleted,
      entries: row && !namesDeleted ? toAdminSignups(row.entries) : [],
    },
  };
}

export type AdminEventRow = {
  id: string;
  title: string;
  status: PostStatusValue;
  dates: PostEvent[];
  signups: SignupTotal | null;
  /** Full names an editor still decides about. */
  waitingNames: number;
};

/** Every event, the last one entered first. */
export async function getAdminEvents(): Promise<AdminEventRow[]> {
  const [posts, waiting] = await Promise.all([
    prisma.post.findMany({
      where: { type: "dogadjaj" },
      select: {
        id: true,
        title: true,
        status: true,
        ...datesAndSignupsSelect,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.eventSignup.groupBy({ by: "postId", where: waitingNames(), _count: true }),
  ]);
  const waitingByPost = new Map(waiting.map(({ postId, _count }) => [postId, _count]));

  return posts.map((post) => {
    const { events, signups: _, ...event } = post;
    const signups = toEventSignups(post);

    return {
      ...event,
      dates: toPostEvents(events),
      signups: signups && { people: signups.people, capacity: signups.settings.capacity },
      waitingNames: waitingByPost.get(post.id) ?? 0,
    };
  });
}

export async function countWaitingNames(): Promise<number> {
  return prisma.eventSignup.count({ where: waitingNames() });
}

/** After the event nobody looks at the public list, so its names need no decision. */
function waitingNames() {
  const today = storedDay(getTodayYmd());

  return {
    ...awaitingApproval,
    list: { namesPublic: true, post: { events: { some: { day: { gte: today } } } } },
  } satisfies Prisma.EventSignupWhereInput;
}
