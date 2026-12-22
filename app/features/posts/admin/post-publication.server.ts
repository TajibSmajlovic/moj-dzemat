import type { Prisma } from "#generated/prisma/client";

import { eventLine } from "#app/features/posts/post-event";
import { postEventSelect, toPostEvents } from "#app/features/posts/post-events.server";
import { plainExcerpt } from "#app/features/posts/post-excerpt";
import { postNotificationResolverHref } from "#app/features/posts/post-routes";
import type { PostTypeValue } from "#app/features/posts/post-type";
import {
  recordFirstPublicationDecision,
  type PublicationDecision,
} from "#app/features/web-push/post-publication.server";
import { getSiteYmd } from "#app/lib/date";

const NOTICE_EXCERPT_CHARS = 140;

/** Announces a post that has just been published for the first time. */
export async function announcePublication(
  tx: Prisma.TransactionClient,
  postId: string,
  now: Date,
): Promise<PublicationDecision> {
  const post = await tx.post.findUniqueOrThrow({
    where: { id: postId },
    select: {
      id: true,
      title: true,
      type: true,
      body: true,
      notifyOnPublish: true,
      events: { select: postEventSelect },
    },
  });
  const nextEvent = toPostEvents(post.events).find(({ day }) => day >= getSiteYmd(now));
  const obituary = post.type === ("smrtovnica" satisfies PostTypeValue);

  return recordFirstPublicationDecision(
    tx,
    {
      id: post.id,
      notifyOnPublish: post.notifyOnPublish,
      category: obituary ? "obituaries" : "news",
      title: obituary ? `Smrtovnica: ${post.title}` : post.title,
      body: nextEvent ? eventLine(nextEvent) : bodyWithoutEvent(obituary, post.body),
      path: postNotificationResolverHref(post.id),
    },
    now,
  );
}

/** Every obituary opens with the same ayah, and its details are on the photo. */
function bodyWithoutEvent(obituary: boolean, body: string): string {
  return obituary ? "Detalji su u objavi." : plainExcerpt(body, NOTICE_EXCERPT_CHARS);
}
