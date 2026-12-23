import type { Prisma } from "#generated/prisma/client";

import type { PostEventView } from "#app/features/posts/components/post-events";
import { compareEvents, toPostEvent, type PostEvent } from "#app/features/posts/post-event";
import { eventCalendarLinks } from "#app/features/posts/post-event-calendar";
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

/** What the post page shows: the event and whether a reminder is still ahead. */
export const postEventViewSelect = {
  ...postEventSelect,
  nextReminderAt: true,
} satisfies Prisma.PostEventSelect;

type SelectedEventView = Prisma.PostEventGetPayload<{ select: typeof postEventViewSelect }>;

/** What the post form edits: the event and its reminder. */
export const adminPostEventSelect = {
  ...postEventSelect,
  reminder: true,
} satisfies Prisma.PostEventSelect;

type SelectedAdminEvent = Prisma.PostEventGetPayload<{ select: typeof adminPostEventSelect }>;
export type AdminPostEvent = PostEvent & Pick<SelectedAdminEvent, "reminder">;

export function toAdminPostEvents(rows: SelectedAdminEvent[]): AdminPostEvent[] {
  return rows
    .map(({ reminder, ...row }) => ({ ...toPostEvent(row), reminder }))
    .sort(compareEvents);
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
  post: { id: string; title: string; updatedAt: Date; events: SelectedEventView[] };
  isPublic: boolean;
  siteUrl: string;
}): PostEventView[] {
  const todayYmd = getTodayYmd();

  return post.events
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
}

export type UpcomingPost = {
  id: string;
  title: string;
  slug: string;
  updatedAt: Date;
  next: PostEvent;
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
      events: { where: inWindow, select: postEventSelect },
    },
  });

  return posts.flatMap(({ events, ...post }) => {
    const [next, ...later] = toPostEvents(events);

    return next ? { ...post, next, later } : [];
  });
}
