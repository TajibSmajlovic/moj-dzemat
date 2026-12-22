import type { Prisma, PushCategory } from "#generated/prisma/client";
import { randomUUID } from "node:crypto";

import type { DueReminder } from "#app/features/important-dates/reminder-contract.server";
import { DAY_MS, HOUR_MS } from "#app/lib/time";
import { prisma } from "#app/server/db.server";
import { env } from "#app/server/env.server";

export type PublicationDecision =
  "not-applicable" | "queued" | "no-subscribers" | "skipped" | "existing";

type PublicationPost = {
  id: string;
  title: string;
  notifyOnPublish: boolean;
  resolverPath: string;
};

export type NotificationSource =
  | {
      category: "posts";
      sourceId: string;
      title: string;
      path: string;
      skipReason: string | null;
    }
  | { category: "announcements"; sourceId: string; message: string }
  | ({ category: "dates"; expired: boolean } & DueReminder);

/** Everything one source contributes to its durable send decision. */
type Decision = {
  key: string;
  sourceId: string;
  skipReason: string | null;
  deadlineAt: Date;
  eventDay: string | null;
  /** Prefix of `eventDay` that marks an occurrence as already decided. */
  occurrence: string | null;
  title: string;
  body: string | null;
  path: string;
};

const ANNOUNCEMENT_TITLE = "Važno obavještenje";

function decide(source: NotificationSource, now: Date): Decision {
  switch (source.category) {
    case "posts": {
      return {
        key: `posts:${source.sourceId}`,
        sourceId: source.sourceId,
        skipReason: source.skipReason,
        deadlineAt: new Date(now.getTime() + DAY_MS),
        eventDay: null,
        occurrence: null,
        title: source.title,
        body: null,
        path: source.path,
      };
    }
    case "announcements": {
      return {
        key: `announcements:${source.sourceId}`,
        sourceId: source.sourceId,
        skipReason: null,
        deadlineAt: new Date(now.getTime() + HOUR_MS),
        eventDay: null,
        occurrence: null,
        title: ANNOUNCEMENT_TITLE,
        body: source.message,
        path: "/",
      };
    }
    case "dates": {
      // A yearly row reminds once per event year; a one-off row once per event day.
      const occurrence = source.yearly ? source.day.slice(0, 4) : source.day;

      return {
        key: `dates:${source.id}:${occurrence}`,
        sourceId: source.id,
        skipReason: null,
        deadlineAt: new Date(source.due.getTime() + HOUR_MS),
        eventDay: source.day,
        occurrence,
        title: source.title,
        body: source.message,
        path: "/",
      };
    }
  }
}

export async function recordFirstPublicationDecision(
  tx: Prisma.TransactionClient,
  post: PublicationPost,
  now: Date,
): Promise<PublicationDecision> {
  return queueNotification(
    tx,
    {
      category: "posts",
      sourceId: post.id,
      title: post.title,
      path: post.resolverPath,
      skipReason: postSkipReason(post),
    },
    now,
  );
}

function postSkipReason(post: PublicationPost): string | null {
  if (!env().WEB_PUSH_ENABLED) {
    return "feature_disabled";
  }

  return post.notifyOnPublish ? null : "notification_not_requested";
}

/** Which of these posts would notify subscribers if published now. Only a first publication does. */
export async function postsThatWouldNotify(
  posts: { id: string; notifyOnPublish: boolean }[],
): Promise<Set<string>> {
  if (!env().WEB_PUSH_ENABLED) return new Set();

  const ids = posts.filter((post) => post.notifyOnPublish).map((post) => post.id);
  const decided = await prisma.pushNotification.findMany({
    where: { category: "posts", sourceId: { in: ids } },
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
  const { category } = source;
  const decision = decide(source, now);

  if (decision.occurrence !== null) {
    // Switching a row between yearly and one-off must not decide the same occurrence twice.
    const prior = await tx.pushNotification.findFirst({
      where: {
        category,
        sourceId: decision.sourceId,
        eventDay: { startsWith: decision.occurrence },
      },
      select: { id: true },
    });

    if (prior) {
      return "existing";
    }
  }

  const expired = source.category === "dates" && source.expired;
  const queued = !expired && decision.skipReason === null;
  const markerId = randomUUID();
  const marker = await tx.pushNotification.upsert({
    where: { decisionKey: decision.key },
    update: {},
    create: {
      id: markerId,
      category,
      sourceId: decision.sourceId,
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
        WHEN 'posts' THEN "posts"
        WHEN 'dates' THEN "dates"
        WHEN 'announcements' THEN "announcements"
      END = 1
  `;
}

export async function cancelPostNotificationWork(
  tx: Prisma.TransactionClient,
  postId: string,
  now: Date,
): Promise<void> {
  return cancelNotifications(tx, { category: "posts", sourceId: postId }, now);
}

/** Cancels pending work for one source, or for a whole category without `sourceId`. */
export async function cancelNotifications(
  tx: Prisma.TransactionClient,
  scope: { category: PushCategory; sourceId?: string },
  now: Date,
): Promise<void> {
  const notification = { ...scope, status: "pending" as const };

  await tx.pushDelivery.updateMany({
    where: { notification, status: { in: ["pending", "sending", "retry"] } },
    data: {
      status: "cancelled",
      resultCode: "cancelled",
      cancelledAt: now,
      leaseOwner: null,
      leaseExpiresAt: null,
    },
  });
  await tx.pushNotification.updateMany({
    where: notification,
    data: { status: "cancelled", cancelledAt: now, body: null },
  });
}
