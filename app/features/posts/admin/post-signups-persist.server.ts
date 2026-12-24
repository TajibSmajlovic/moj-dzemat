import type { Prisma } from "#generated/prisma/client";

import type { EventDays } from "#app/features/posts/post-event";
import type { PostTypeValue } from "#app/features/posts/post-type";
import {
  lastDayRefusal,
  lastDeletedEventDay,
  movedLastDay,
  type SignupSettings,
} from "#app/features/posts/signups/signup";
import { dateToYmd, siteDayOf, storedDay } from "#app/lib/date";
import { FormError } from "#app/server/form-error.server";

/** Starts the sign-ups of a new event. */
export async function createPostSignups(
  tx: Prisma.TransactionClient,
  {
    postId,
    settings,
    days,
    now,
  }: { postId: string; settings: SignupSettings; days: EventDays | null; now: Date },
) {
  if (!days) {
    throw refusal("signups.enabled", "Da biste primali prijave, upišite datum.");
  }

  const message = lastDayRefusal({
    ...settings,
    ...days,
    savedLastDay: null,
    today: siteDayOf(now),
  });

  if (message) throw refusal("signups.lastDay", message);

  await tx.postSignups.create({ data: { postId, ...storedSettings(settings) } });
}

/**
   Keeps the sign-ups in step with a saved post. The last day moves with the
   event. A change of the type never deletes people who signed up, or their
   total once the names are deleted.
 */
export async function followSavedPost(
  tx: Prisma.TransactionClient,
  {
    postId,
    type,
    from,
    to,
    now,
  }: {
    postId: string;
    type: PostTypeValue;
    from: EventDays | null;
    to: EventDays | null;
    now: Date;
  },
) {
  const saved = await tx.postSignups.findUnique({
    where: { postId },
    select: { lastDay: true, finalPeople: true, _count: { select: { entries: true } } },
  });

  if (!saved) return;

  if (type !== "dogadjaj") {
    if (saved._count.entries > 0 || saved.finalPeople !== null) {
      throw refusal(
        "type",
        "Na ovaj događaj su se ljudi prijavili, pa mu ne možete promijeniti vrstu.",
      );
    }

    await tx.postSignups.delete({ where: { postId } });

    return;
  }

  if (!to) return;

  const today = siteDayOf(now);
  const lastDay = movedLastDay({ lastDay: dateToYmd(saved.lastDay), from, to, today });

  await tx.postSignups.update({
    where: { postId },
    data: {
      lastDay: storedDay(lastDay),
      // The event takes place again, so its sign-ups are counted from the start.
      ...(to.endsOn > lastDeletedEventDay(today) && { finalPeople: null }),
    },
  });
}

export function storedSettings({ lastDay, ...settings }: SignupSettings) {
  return { ...settings, lastDay: storedDay(lastDay) };
}

function refusal(field: string, message: string): FormError {
  return new FormError(message, { fieldErrors: { [field]: [message] } });
}
