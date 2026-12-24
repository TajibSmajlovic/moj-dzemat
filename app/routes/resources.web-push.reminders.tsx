import { timingSafeEqual } from "node:crypto";

import { cleanUpSignups } from "#app/features/posts/signups/signup-cleanup.server";
import { remindersEnabled } from "#app/features/web-push/reminder-clock.server";
import { wakeReminders } from "#app/features/web-push/reminders.server";
import { env } from "#app/server/env.server";
import { logger } from "#app/server/logger.server";
import { getClientIp, reminderLimiter } from "#app/server/rate-limit.server";

import type { Route } from "./+types/resources.web-push.reminders";

function reply(status: number) {
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== "POST") return reply(405);
  if (!reminderLimiter.check(getClientIp(request)).ok) return reply(429);
  const secret = env().REMINDER_WAKE_SECRET;

  if (!secret || !remindersEnabled()) return reply(404);
  const header = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);

  if (header.length !== expected.length || !timingSafeEqual(header, expected)) {
    logger.warn("reminder wake authentication failed");

    return reply(401);
  }

  if (new URL(request.url).search) return reply(400);
  // The Node adapter supplies a stream even for empty requests.
  if (Number(request.headers.get("content-length")) > 0) return reply(400);

  if (request.body) {
    const reader = request.body.getReader();

    try {
      const { done } = await reader.read();

      if (!done) return reply(400);
    } finally {
      reader.releaseLock();
    }
  }

  cleanUpSignups();

  try {
    await wakeReminders();

    return reply(204);
  } catch {
    logger.error("reminder wake failed");

    return reply(503);
  }
}
