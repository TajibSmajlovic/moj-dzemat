import type { Prisma, PushCategory } from "#generated/prisma/client";
import { randomUUID } from "node:crypto";

import type { DueDateReminder } from "#app/features/important-dates/reminder-contract.server";
import type { DuePostReminder } from "#app/features/posts/post-reminder-contract.server";
import { DAY_MS, HOUR_MS } from "#app/lib/time";
import { prisma } from "#app/server/db.server";
import { env } from "#app/server/env.server";

export type PublicationDecision =
  "not-applicable" | "queued" | "no-subscribers" | "skipped" | "existing";

/** A post as phones announce it. */
export type PublicationNotice = {
  category: Extract<PushCategory, "obituaries" | "news">;
  title: string;
  body: string;
  path: string;
};

export type NotificationSource =
  | ({ source: "post"; id: string; skipReason: string | null } & PublicationNotice)
  | { source: "announcement"; id: string; message: string }
  | ({ source: "importantDate"; expired: boolean } & DueDateReminder)
  | ({ source: "postEvent"; expired: boolean } & DuePostReminder);

/** Everything one source contributes to its durable send decision. */
type Decision = {
  key: string;
  category: PushCategory;
  skipReason: string | null;
  deadlineAt: Date;
  eventDay: string | null;
  /** Prefix of `eventDay` that marks an occurrence as already decided. */
  occurrence: string | null;
  title: string;
  body: string;
  path: string;
};

const ANNOUNCEMENT_TITLE = "Hitna poruka";

function decide(source: NotificationSource, now: Date): Decision {
  switch (source.source) {
    case "post": {
      return {
        key: postDecisionKey(source.id),
        category: source.category,
        skipReason: source.skipReason,
        deadlineAt: new Date(now.getTime() + DAY_MS),
        eventDay: null,
        occurrence: null,
        title: source.title,
        body: source.body,
        path: source.path,
      };
    }
    case "announcement": {
      return {
        key: `announcements:${source.id}`,
        category: "announcements",
        skipReason: null,
        deadlineAt: new Date(now.getTime() + HOUR_MS),
        eventDay: null,
        occurrence: null,
        title: ANNOUNCEMENT_TITLE,
        body: source.message,
        path: "/",
      };
    }
    case "importantDate": {
      // A yearly row reminds once per event year; a one-off row once per event day.
      const occurrence = source.yearly ? source.day.slice(0, 4) : source.day;

      return {
        key: `dates:${source.id}:${occurrence}`,
        category: "reminders",
        skipReason: null,
        deadlineAt: new Date(source.due.getTime() + HOUR_MS),
        eventDay: source.day,
        occurrence,
        title: source.title,
        body: source.message,
        path: "/",
      };
    }
    case "postEvent": {
      // Keyed by send time: an editor who moves the event or picks another slot asks again.
      return {
        key: `events:${source.id}:${source.due.toISOString()}`,
        category: "reminders",
        skipReason: null,
        deadlineAt: new Date(source.due.getTime() + HOUR_MS),
        eventDay: source.day,
        occurrence: null,
        title: source.title,
        body: source.message,
        path: source.path,
      };
    }
  }
}

function postDecisionKey(postId: string): string {
  return `posts:${postId}`;
}

export async function recordFirstPublicationDecision(
  tx: Prisma.TransactionClient,
  post: { id: string; notifyOnPublish: boolean } & PublicationNotice,
  now: Date,
): Promise<PublicationDecision> {
  const { notifyOnPublish, ...notice } = post;

  return queueNotification(
    tx,
    { source: "post", ...notice, skipReason: postSkipReason(notifyOnPublish) },
    now,
  );
}

function postSkipReason(notifyOnPublish: boolean): string | null {
  if (!env().WEB_PUSH_ENABLED) {
    return "feature_disabled";
  }

  return notifyOnPublish ? null : "notification_not_requested";
}

/** Which of these posts would notify subscribers if published now. Only a first publication does. */
export async function postsThatWouldNotify(
  posts: { id: string; notifyOnPublish: boolean }[],
): Promise<Set<string>> {
  if (!env().WEB_PUSH_ENABLED) return new Set();

  const ids = posts.filter((post) => post.notifyOnPublish).map((post) => post.id);
  const decided = await prisma.pushNotification.findMany({
    where: { source: "post", sourceId: { in: ids } },
    select: { sourceId: true },
  });
  const decidedIds = new Set(decided.map(({ sourceId }) => sourceId));

  return new Set(ids.filter((id) => !decidedIds.has(id)));
}

/**
 * Records the one send decision for a source and, unless skipped, queues a
 * delivery for every unexpired subscription that chose its category.
 */
export async function queueNotification(
  tx: Prisma.TransactionClient,
  source: NotificationSource,
  now: Date,
): Promise<PublicationDecision> {
  const decision = decide(source, now);
  const { category } = decision;

  if (decision.occurrence !== null) {
    // Switching a row between yearly and one-off must not decide the same occurrence twice.
    const prior = await tx.pushNotification.findFirst({
      where: {
        source: source.source,
        sourceId: source.id,
        eventDay: { startsWith: decision.occurrence },
      },
      select: { id: true },
    });

    if (prior) {
      return "existing";
    }
  }

  const expired = "expired" in source && source.expired;
  const queued = !expired && decision.skipReason === null;
  const markerId = randomUUID();
  const marker = await tx.pushNotification.upsert({
    where: { decisionKey: decision.key },
    update: {},
    create: {
      id: markerId,
      category,
      source: source.source,
      sourceId: source.id,
      decisionKey: decision.key,
      eventDay: decision.eventDay,
      status: expired ? "expired" : queued ? "pending" : "skipped",
      expiredAt: expired ? now : null,
      skipReason: decision.skipReason,
      titleSnapshot: decision.title,
      body: queued ? decision.body : null,
      resolverPathSnapshot: decision.path,
      deadlineAt: decision.deadlineAt,
    },
    select: { id: true },
  });

  if (marker.id !== markerId) {
    return "existing";
  }

  if (!queued) {
    return "skipped";
  }

  const deliveryCount = await insertDeliveries(tx, marker.id, category, now);

  if (deliveryCount === 0) {
    await tx.pushNotification.update({
      where: { id: marker.id },
      data: { status: "completed", completedAt: now, body: null },
    });

    return "no-subscribers";
  }

  return "queued";
}

function insertDeliveries(
  tx: Prisma.TransactionClient,
  notificationId: string,
  category: PushCategory,
  now: Date,
): Promise<number> {
  return tx.$executeRaw`
    INSERT INTO "PushDelivery" (
      "notificationId",
      "subscriptionId",
      "endpointHashSnapshot",
      "nextAttemptAt",
      "createdAt",
      "updatedAt"
    )
    SELECT
      ${notificationId},
      "id",
      "endpointHash",
      ${now},
      ${now},
      ${now}
    FROM "PushSubscription"
    WHERE ("expiresAt" IS NULL OR "expiresAt" > ${now})
      AND CASE ${category}
        WHEN 'obituaries' THEN "obituaries"
        WHEN 'news' THEN "news"
        WHEN 'reminders' THEN "reminders"
        WHEN 'announcements' THEN "announcements"
      END = 1
  `;
}

export async function cancelPostNotificationWork(
  tx: Prisma.TransactionClient,
  postId: string,
  now: Date,
): Promise<void> {
  return cancelNotifications(tx, { source: "post", sourceId: postId }, now);
}

/** Cancels the pending notifications in `scope` and everything still queued for them. */
export async function cancelNotifications(
  tx: Prisma.TransactionClient,
  scope: Pick<Prisma.PushNotificationWhereInput, "id" | "category" | "source" | "sourceId">,
  now: Date,
): Promise<void> {
  const notification = { ...scope, status: "pending" as const };

  await cancelDeliveries(tx, { notification }, now);
  await tx.pushNotification.updateMany({
    where: notification,
    data: { status: "cancelled", cancelledAt: now, body: null },
  });
}

/** Cancels the unfinished deliveries in `scope`. Finished ones keep their result. */
export async function cancelDeliveries(
  tx: Prisma.TransactionClient,
  scope: Pick<Prisma.PushDeliveryWhereInput, "id" | "notification" | "subscriptionId">,
  now: Date,
): Promise<void> {
  await tx.pushDelivery.updateMany({
    where: { ...scope, status: { in: ["pending", "sending", "retry"] } },
    data: {
      status: "cancelled",
      resultCode: "cancelled",
      cancelledAt: now,
      leaseOwner: null,
      leaseExpiresAt: null,
    },
  });
}
