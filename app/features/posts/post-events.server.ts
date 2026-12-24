import type { Prisma } from "#generated/prisma/client";

import type { PostEventView, SignupEntrance } from "#app/features/posts/components/post-events";
import {
  compareEvents,
  splitByToday,
  toPostEvent,
  type PostEvent,
} from "#app/features/posts/post-event";
import { eventCalendarLinks } from "#app/features/posts/post-event-calendar";
import { plainExcerpt } from "#app/features/posts/post-excerpt";
import { signupHref } from "#app/features/posts/post-routes";
import { postSignupsSelect, toEventSignups } from "#app/features/posts/signups/signup-state.server";
import { getTodayYmd, ymdToUtcDate, type DayWindow } from "#app/lib/date";
import { invariant } from "#app/lib/invariant";
import { prisma } from "#app/server/db.server";

export const postEventSelect = {
  id: true,
  day: true,
  startMinute: true,
  endMinute: true,
  afterPrayer: true,
  location: true,
} satisfies Prisma.PostEventSelect;

type SelectedEvent = Prisma.PostEventGetPayload<{ select: typeof postEventSelect }>;

/** When an event takes place, which reminders are still ahead, and its sign-ups. */
export const datesAndSignupsSelect = {
  events: { select: { ...postEventSelect, nextReminderAt: true } },
  signups: { select: postSignupsSelect },
} satisfies Prisma.PostSelect;

type DatesAndSignups = Prisma.PostGetPayload<{ select: typeof datesAndSignupsSelect }>;

/** What the post form edits: the event and its reminder. */
export const adminPostEventSelect = {
  ...postEventSelect,
  reminder: true,
} satisfies Prisma.PostEventSelect;

type SelectedAdminEvent = Prisma.PostEventGetPayload<{ select: typeof adminPostEventSelect }>;
export type AdminPostEvent = PostEvent & Pick<SelectedAdminEvent, "reminder">;

export function toAdminPostEvents(rows: SelectedAdminEvent[]): AdminPostEvent[] {
  return rows.map((row) => ({ ...toPostEvent(row), reminder: row.reminder })).sort(compareEvents);
}

/** The events of one post, in the order they take place. */
export function toPostEvents(rows: SelectedEvent[]): PostEvent[] {
  return rows.map((row) => toPostEvent(row)).sort(compareEvents);
}

/** The events as the post page shows them. Only upcoming public ones can be saved. */
export function toPostEventViews({
  post,
  isPublic,
  siteUrl,
}: {
  post: { id: string; title: string; updatedAt: Date } & DatesAndSignups;
  isPublic: boolean;
  siteUrl: string;
}): { events: PostEventView[]; signup: SignupEntrance | null } {
  const todayYmd = getTodayYmd();
  const events = post.events
    .map(({ nextReminderAt, ...row }) => {
      const event = toPostEvent(row);
      const past = event.day < todayYmd;

      return {
        ...event,
        past,
        reminderAhead: nextReminderAt !== null,
        calendar: isPublic && !past ? eventCalendarLinks({ event, post, siteUrl }) : null,
      };
    })
    .sort(compareEvents);

  return { events, signup: toSignupEntrance(post, isPublic) };
}

function toSignupEntrance(
  post: { id: string } & DatesAndSignups,
  isPublic: boolean,
): SignupEntrance | null {
  const signups = toEventSignups(post);

  if (!signups || signups.state.kind === "finished") return null;

  return {
    state: signups.state,
    lastDay: signups.settings.lastDay,
    attending: signups.settings.namesPublic ? signups.people : 0,
    href: isPublic ? signupHref(post.id) : null,
  };
}

/** Where to sign up, or `null` when nobody new can right now. */
function openSignupHref(post: { id: string } & DatesAndSignups): string | null {
  return toEventSignups(post)?.state.kind === "open" ? signupHref(post.id) : null;
}

export type UpcomingPost = {
  id: string;
  title: string;
  slug: string;
  updatedAt: Date;
  next: PostEvent;
  /** Where to sign up, or `null` when nobody new can right now. */
  signupHref: string | null;
  later: PostEvent[];
};

/** Published posts with an event in the window, each once with its next event. */
export async function getUpcomingPosts({ fromYmd, untilYmd }: DayWindow): Promise<UpcomingPost[]> {
  const from = ymdToUtcDate(fromYmd);
  const until = ymdToUtcDate(untilYmd);

  invariant(from && until, "The window must have valid days");

  const inWindow = { day: { gte: from, lt: until } } satisfies Prisma.PostEventWhereInput;
  const posts = await prisma.post.findMany({
    where: { status: "published", events: { some: inWindow } },
    select: {
      id: true,
      title: true,
      slug: true,
      updatedAt: true,
      ...datesAndSignupsSelect,
    },
  });

  return posts.flatMap((post) => {
    const { events, signups: _, ...rest } = post;
    const [next, ...later] = toPostEvents(events).filter(
      ({ day }) => day >= fromYmd && day < untilYmd,
    );

    return next ? { ...rest, next, later, signupHref: openSignupHref(post) } : [];
  });
}

export type PublicEvent = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  /** In the order they take place. */
  dates: PostEvent[];
  /** Where to sign up, or `null` when nobody new can right now. */
  signupHref: string | null;
};

/** Every public event, the soonest first and then what has passed. */
export async function getPublicEvents(todayYmd: string) {
  const posts = await prisma.post.findMany({
    where: { status: "published", type: "dogadjaj" },
    select: {
      id: true,
      slug: true,
      title: true,
      body: true,
      ...datesAndSignupsSelect,
    },
  });

  return splitByToday(
    posts.map((post): PublicEvent => ({
      id: post.id,
      slug: post.slug,
      title: post.title,
      excerpt: plainExcerpt(post.body),
      dates: toPostEvents(post.events),
      signupHref: openSignupHref(post),
    })),
    todayYmd,
  );
}
