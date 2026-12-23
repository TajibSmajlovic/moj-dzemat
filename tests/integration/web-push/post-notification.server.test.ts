import { describe, expect, it, vi } from "vitest";

vi.mock("#app/server/env.server", () => ({
  env: () => ({ WEB_PUSH_ENABLED: true }),
}));

import { postNotificationResolverHref } from "#app/features/posts/post-routes";
import {
  postsThatWouldNotify,
  recordFirstPublicationDecision,
} from "#app/features/web-push/post-publication.server";
import { prisma } from "#app/server/db.server";

function noticeOf({
  id,
  title,
  notifyOnPublish,
}: {
  id: string;
  title: string;
  notifyOnPublish: boolean;
}) {
  const path = postNotificationResolverHref(id);

  return { id, notifyOnPublish, category: "news" as const, title, body: "Tekst objave.", path };
}

describe("first-publication Web Push decision", () => {
  it("completes without reporting queued work when there are no subscribers", async () => {
    const now = new Date("2026-08-09T12:00:00.000Z");
    const post = await prisma.post.create({
      data: {
        title: "Objava bez pretplatnika",
        slug: "objava-bez-pretplatnika",
        type: "obavijest",
        body: "Tekst objave.",
        status: "published",
        notifyOnPublish: true,
      },
    });

    const decision = await prisma.$transaction((tx) =>
      recordFirstPublicationDecision(tx, noticeOf(post), now),
    );

    expect(decision).toBe("no-subscribers");
    await expect(
      prisma.pushNotification.findUnique({ where: { decisionKey: "posts:" + post.id } }),
    ).resolves.toMatchObject({ status: "completed", completedAt: now });
    await expect(prisma.pushDelivery.count()).resolves.toBe(0);
  });

  it("queues exactly one delivery for an active subscriber", async () => {
    const now = new Date("2026-08-09T12:00:00.000Z");
    const post = await prisma.post.create({
      data: {
        title: "Objava za pretplatnika",
        slug: "objava-za-pretplatnika",
        type: "obavijest",
        body: "Tekst objave.",
        status: "published",
        notifyOnPublish: true,
      },
    });
    const subscription = await prisma.pushSubscription.create({
      data: {
        endpointHash: `v1:${"a".repeat(43)}`,
        encryptedSubscription: "test-envelope",
      },
    });

    const decision = await prisma.$transaction((tx) =>
      recordFirstPublicationDecision(tx, noticeOf(post), now),
    );

    expect(decision).toBe("queued");
    await expect(prisma.pushDelivery.findFirst()).resolves.toMatchObject({
      subscriptionId: subscription.id,
      endpointHashSnapshot: subscription.endpointHash,
      status: "pending",
      attemptCount: 0,
    });
  });
});

describe("postsThatWouldNotify", () => {
  it("leaves out posts without a requested notification and posts published before", async () => {
    const create = (slug: string, notifyOnPublish: boolean) =>
      prisma.post.create({
        data: {
          title: slug,
          slug,
          type: "obavijest",
          body: "Tekst objave.",
          status: "draft",
          notifyOnPublish,
        },
      });
    const draft = await create("novi-nacrt", true);
    const quietDraft = await create("nacrt-bez-obavijesti", false);
    const hiddenAgain = await create("ranije-objavljena", true);

    await prisma.$transaction((tx) =>
      recordFirstPublicationDecision(
        tx,
        noticeOf(hiddenAgain),
        new Date("2026-08-09T12:00:00.000Z"),
      ),
    );

    await expect(postsThatWouldNotify([draft, quietDraft, hiddenAgain])).resolves.toEqual(
      new Set([draft.id]),
    );
  });
});
