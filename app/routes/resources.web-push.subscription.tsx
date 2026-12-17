import { z } from "zod";

import { preferenceSchema, type Preferences } from "#app/features/web-push/preferences";
import {
  deletePushSubscription,
  parseBrowserSubscription,
  readLimitedJson,
  requireExactOrigin,
  upsertPushSubscription,
} from "#app/features/web-push/subscription.server";
import { env } from "#app/server/env.server";
import { getClientIp, webPushSubscriptionLimiter } from "#app/server/rate-limit.server";

import type { Route } from "./+types/resources.web-push.subscription";

const RESPONSE_HEADERS = { "Cache-Control": "no-store" };

export async function action({ request }: Route.ActionArgs) {
  requireExactOrigin(request);

  const rateLimit = webPushSubscriptionLimiter.check(getClientIp(request));

  if (!rateLimit.ok) {
    return new Response("Previše zahtjeva. Pokušajte ponovo kasnije.", {
      status: 429,
      headers: {
        ...RESPONSE_HEADERS,
        "Retry-After": String(Math.max(1, Math.ceil(rateLimit.resetInMs / 1000))),
      },
    });
  }

  switch (request.method) {
    case "PUT": {
      return subscribe(request);
    }
    case "DELETE": {
      return unsubscribe(request);
    }
    default: {
      return new Response("Metoda nije podržana.", {
        status: 405,
        headers: { ...RESPONSE_HEADERS, Allow: "PUT, DELETE" },
      });
    }
  }
}

async function subscribe(request: Request): Promise<Response> {
  if (!env().WEB_PUSH_ENABLED) {
    return new Response("Web Push trenutno nije dostupan.", {
      status: 503,
      headers: RESPONSE_HEADERS,
    });
  }

  const body = await readLimitedJson(request);
  const subscription = parseBrowserSubscription(body);
  const mode = subscribeMode(body);

  if (mode === null) {
    return new Response(null, { status: 400, headers: RESPONSE_HEADERS });
  }

  const saved = await upsertPushSubscription(subscription, mode);

  // Workers from before notification choices expect an empty reply.
  return mode === "legacy"
    ? new Response(null, { status: 204, headers: RESPONSE_HEADERS })
    : Response.json(saved, { headers: RESPONSE_HEADERS });
}

/**
 * What a subscribe request asks for: new choices, a refresh that keeps the
 * stored choices, or a legacy posts-only subscription. `null` for invalid choices.
 */
function subscribeMode(body: unknown): Preferences | "sync" | "legacy" | null {
  const request = subscribeRequestSchema.safeParse(body);

  if (!request.success) {
    return "legacy";
  }

  if (request.data.preferences === undefined) {
    return request.data.sync === true ? "sync" : "legacy";
  }

  const preferences = preferenceSchema.safeParse(request.data.preferences);

  return preferences.success ? preferences.data : null;
}

const subscribeRequestSchema = z.looseObject({
  preferences: z.unknown().optional(),
  sync: z.unknown().optional(),
});

async function unsubscribe(request: Request): Promise<Response> {
  const body = await readLimitedJson(request);
  const endpointHash =
    body && typeof body === "object" ? (body as Record<string, unknown>).endpointHash : null;

  await deletePushSubscription(endpointHash);

  return new Response(null, { status: 204, headers: RESPONSE_HEADERS });
}
