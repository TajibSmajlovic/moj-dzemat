import { randomUUID } from "node:crypto";

import { sendWebPushDeliveryBatch } from "#app/features/web-push/delivery.server";
import { DAY_MS, SECOND_MS } from "#app/lib/time";
import { prisma } from "#app/server/db.server";
import { env } from "#app/server/env.server";
import { logger } from "#app/server/logger.server";

const NORMAL_KICK_COOLDOWN_MS = 30 * SECOND_MS;
const WORK_BUDGET_MS = 10 * SECOND_MS;
const MIN_OUTBOUND_REMAINING_MS = 6 * SECOND_MS;
const TERMINAL_DELIVERY_STATUSES = ["sent", "failed", "cancelled"] as const;

let activeRun: Promise<void> | null = null;
let lastNormalKickAt = 0;
let followup: Promise<void> | null = null;

export function dispatchNow(): Promise<void> {
  if (activeRun) {
    followup ??= activeRun.finally(() => {
      followup = null;

      return dispatchNow();
    });

    return followup;
  }

  activeRun = runDispatcher().finally(() => {
    activeRun = null;
  });

  return activeRun;
}

export function kickWebPushDispatcher(options: { bypassCooldown?: boolean } = {}): void {
  const now = Date.now();

  if (!options.bypassCooldown) {
    if (activeRun || now - lastNormalKickAt < NORMAL_KICK_COOLDOWN_MS) return;
    lastNormalKickAt = now;
  }

  void dispatchNow().catch((error: unknown) =>
    logger.error(
      { errorType: error instanceof Error ? error.name : "unknown" },
      "web push dispatcher failed",
    ),
  );
}

async function runDispatcher(): Promise<void> {
  const startedAt = Date.now();
  const owner = randomUUID();

  await runMaintenance(new Date());

  if (!env().WEB_PUSH_ENABLED) return;

  while (Date.now() - startedAt < WORK_BUDGET_MS) {
    await completeFinishedNotifications(new Date());
    if (WORK_BUDGET_MS - (Date.now() - startedAt) <= MIN_OUTBOUND_REMAINING_MS) break;

    const result = await sendWebPushDeliveryBatch(owner, new Date());

    await completeFinishedNotifications(new Date());
    if (!result.progressed || result.fatalVapid) return;
  }

  setTimeout(() => kickWebPushDispatcher({ bypassCooldown: true }), SECOND_MS).unref();
}

async function runMaintenance(now: Date): Promise<void> {
  const expired = await prisma.pushNotification.findMany({
    where: { status: "pending", deadlineAt: { lte: now } },
    select: { id: true },
    take: 20,
  });

  if (expired.length > 0) {
    const ids = expired.map(({ id }) => id);

    await prisma.$transaction([
      prisma.pushDelivery.updateMany({
        where: { notificationId: { in: ids }, status: { in: ["pending", "sending", "retry"] } },
        data: {
          status: "failed",
          resultCode: "expired",
          failedAt: now,
          leaseOwner: null,
          leaseExpiresAt: null,
        },
      }),
      prisma.pushNotification.updateMany({
        where: { id: { in: ids }, status: "pending" },
        data: { status: "expired", expiredAt: now, body: null },
      }),
    ]);
    logger.info({ count: ids.length }, "web push notifications expired");
  }

  const retentionCutoff = new Date(now.getTime() - 30 * DAY_MS);
  const oldDeliveries = await prisma.pushDelivery.findMany({
    where: {
      status: { in: [...TERMINAL_DELIVERY_STATUSES] },
      updatedAt: { lt: retentionCutoff },
    },
    select: { id: true },
    orderBy: { updatedAt: "asc" },
    take: 100,
  });

  if (oldDeliveries.length > 0) {
    await prisma.pushDelivery.deleteMany({
      where: { id: { in: oldDeliveries.map(({ id }) => id) } },
    });
  }

  await prisma.pushSubscription.deleteMany({ where: { expiresAt: { lte: now } } });
}

async function completeFinishedNotifications(now: Date): Promise<void> {
  await prisma.pushNotification.updateMany({
    where: {
      status: "pending",
      deliveries: { none: { status: { in: ["pending", "sending", "retry"] } } },
    },
    data: { status: "completed", completedAt: now, body: null },
  });
}
