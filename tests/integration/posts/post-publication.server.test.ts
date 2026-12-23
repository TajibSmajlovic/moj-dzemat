import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setPostStatus } from "#app/features/posts/admin/post-admin.server";
import { prisma } from "#app/server/db.server";
import type * as EnvModule from "#app/server/env.server";

import { createPost, createPostEvent, createUser } from "../../factories";

vi.mock("#app/server/env.server", async (importOriginal) => {
  const actual = await importOriginal<typeof EnvModule>();

  return { ...actual, env: () => ({ ...actual.env(), WEB_PUSH_ENABLED: true }) };
});
vi.mock("#app/features/web-push/dispatcher.server", () => ({ kickWebPushDispatcher: vi.fn() }));

type NewPost = Parameters<typeof createPost>[0];

async function announce(fields: NewPost, events: { day: string; startMinute?: number }[] = []) {
  const { user } = await createUser();
  const post = await createPost({ ...fields, status: "draft" });

  await prisma.post.update({ where: { id: post.id }, data: { notifyOnPublish: true } });
  // Without a subscriber the finished notification no longer keeps its text.
  await prisma.pushSubscription.create({
    data: { endpointHash: "device", encryptedSubscription: "fixture" },
  });

  for (const event of events) await createPostEvent({ postId: post.id, ...event });

  await setPostStatus(post.id, "published", user.id);

  return prisma.pushNotification.findFirstOrThrow({
    select: { category: true, titleSnapshot: true, body: true },
  });
}

describe("what a published post tells subscribers", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2027-01-05T10:00:00Z"), toFake: ["Date"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("says that an obituary is one and when the event is", async () => {
    const notice = await announce(
      { type: "smrtovnica", title: "Ime Prezime", body: "<p>Ajet</p>" },
      [{ day: "2027-01-06", startMinute: 780 }],
    );

    expect(notice).toEqual({
      category: "obituaries",
      titleSnapshot: "Smrtovnica: Ime Prezime",
      body: "srijeda, 6. januar 2027. · u 13:00",
    });
  });

  it("does not repeat the opening ayah of an obituary without an event", async () => {
    const notice = await announce({
      type: "smrtovnica",
      title: "Ime Prezime",
      body: "<p>Ajet</p>",
    });

    expect(notice.body).toBe("Detalji su u objavi.");
  });

  it("names the next event of an announcement, not one that has passed", async () => {
    const notice = await announce({ type: "obavijest", title: "Upis u mekteb" }, [
      { day: "2027-01-02" },
      { day: "2027-01-09", startMinute: 540 },
    ]);

    expect(notice).toMatchObject({
      category: "news",
      titleSnapshot: "Upis u mekteb",
      body: "subota, 9. januar 2027. · u 09:00",
    });
  });

  it("opens news without an event with the start of its text", async () => {
    const notice = await announce({
      type: "hutba",
      title: "O strpljenju",
      body: "<h2>Uvod</h2><p>Strpljenje je pola vjere.</p>",
    });

    expect(notice).toMatchObject({ category: "news", body: "Uvod Strpljenje je pola vjere." });
  });
});
