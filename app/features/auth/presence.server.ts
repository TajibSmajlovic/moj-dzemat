import { TTLCache } from "@isaacs/ttlcache";

import type { CurrentUser } from "#app/features/auth/auth-context";
import { MINUTE_MS } from "#app/lib/time";

const online = new TTLCache<string, string | null>({ ttl: MINUTE_MS });

export function checkIn({ id, name }: CurrentUser) {
  const trimmed = name?.trim() ?? null;

  online.set(id, trimmed === "" ? null : trimmed);

  const others = [];

  for (const [userId, displayName] of online) {
    const remainingMs = online.getRemainingTTL(userId);

    if (userId !== id && remainingMs > 0) {
      others.push({ name: displayName, remainingMs });
    }
  }

  return others;
}
