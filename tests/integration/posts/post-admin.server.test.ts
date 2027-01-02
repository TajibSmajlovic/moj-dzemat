import { describe, expect, it } from "vitest";

import { createOrUpdatePostFromForm } from "#app/features/posts/admin/post-admin.server";
import { adminPostPreviewHref, postHref } from "#app/features/posts/post-routes";
import { MAX_VIDEOS_PER_POST, youtubeWatchUrl } from "#app/features/posts/post-video";
import { prisma } from "#app/server/db.server";

import { createPost, createProject, createUser } from "../../factories";
import { tinyPngFile } from "../../helpers/png";

/**
 * Action helpers may return either a real `Response` (the redirect path)
 * or react-router's `data()` envelope (`{ type, data, init }` for the
 * 4xx paths). Normalise both so assertions stay readable.
 */
function statusOf(result: unknown): number {
  if (result instanceof Response) return result.status;
  const init = (result as { init?: ResponseInit | null }).init;

  return init?.status ?? 200;
}

function payloadOf(result: unknown): unknown {
  if (result instanceof Response) return null;

  return (result as { data: unknown }).data;
}

type ConformReply = {
  result: { error: Record<string, string[] | undefined> };
};

const VIDEO_ONE = "dQw4w9WgXcQ";
const VIDEO_TWO = "oHg5SJYRHA0";
const VIDEO_THREE = "9bZkp7q19f0";
const VIDEO_FOUR = "M7lc1UVf-VE";

function validPostFormData({ slug = `video-post-${Date.now()}` }: { slug?: string } = {}) {
  const formData = new FormData();

  formData.set("title", "Objava sa videom");
  formData.set("slug", slug);
  formData.set("type", "obavijest");
  formData.set("body", "Tekst objave.");
  formData.set("publish", "on");

  return formData;
}

const save = (formData: FormData, authorId: string, intent: "create" | "update") =>
  createOrUpdatePostFromForm({ formData, authorId, intent, canLinkProjects: true });

describe("createOrUpdatePostFromForm", () => {
  it("keeps existing project links for content editors and refuses a submitted link", async () => {
    const { user } = await createUser({ roleIds: ["editor"] });
    const project = await createProject();
    const post = await createPost({ projectId: project.id });
    const formData = validPostFormData({ slug: post.slug });

    formData.set("id", post.id);
    const update = () =>
      createOrUpdatePostFromForm({ formData, authorId: user.id, intent: "update" });

    expect(statusOf(await update())).toBe(302);
    formData.set("projectId", "");
    await expect(update()).rejects.toMatchObject({ status: 403 });
    expect(await prisma.post.findUnique({ where: { id: post.id } })).toMatchObject({
      projectId: project.id,
      title: "Objava sa videom",
    });
  });

  describe("create", () => {
    it("persists the post and redirects to its public URL with a toast cookie", async () => {
      const { user } = await createUser();
      const formData = new FormData();

      formData.set("title", "Prva objava");
      formData.set("slug", "prva-objava");
      formData.set("type", "obavijest");
      formData.set("body", "Tijelo objave.");
      formData.set("publish", "on");

      const response = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(response).toBeInstanceOf(Response);
      const res = response as Response;

      expect(res.status).toBe(302);
      expect(res.headers.get("Location")).toBe(postHref("prva-objava"));
      expect(res.headers.get("Set-Cookie")).toMatch(/mdz_toast=/);

      const stored = await prisma.post.findUnique({ where: { slug: "prva-objava" } });

      expect(stored?.title).toBe("Prva objava");
      expect(stored?.type).toBe("obavijest");
      expect(stored?.authorId).toBe(user.id);
      expect(stored?.status).toBe("published");
      expect(stored?.featured).toBe(false);
      expect(stored?.pinned).toBe(false);
    });

    it("flips featured/pinned when the checkbox values arrive as 'on'", async () => {
      const { user } = await createUser();
      const formData = new FormData();

      formData.set("title", "Naslov");
      formData.set("slug", "naslov");
      formData.set("type", "hutba");
      formData.set("body", "Tekst hutbe.");
      formData.set("publish", "on");
      formData.set("featured", "on");
      formData.set("featuredUntil", "2030-09-13");
      formData.set("pinned", "on");
      formData.set("pinnedUntil", "none");

      await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      const stored = await prisma.post.findUnique({ where: { slug: "naslov" } });

      expect(stored).toMatchObject({
        featured: true,
        featuredUntil: new Date("2030-09-13T00:00:00Z"),
        pinned: true,
        pinnedUntil: null,
      });
    });

    it("asks for the last day of a highlight whose date was cleared", async () => {
      const { user } = await createUser();
      const formData = validPostFormData({ slug: "bez-datuma" });

      formData.set("featured", "on");
      formData.set("featuredUntil", "");

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(statusOf(result)).toBe(400);
      expect(payloadOf(result)).toMatchObject({
        result: { error: { featuredUntil: ["Odaberite posljednji dan."] } },
      });
      await expect(prisma.post.count({ where: { slug: "bez-datuma" } })).resolves.toBe(0);
    });

    it("can save a draft and redirects to the admin preview instead of the public URL", async () => {
      const { user } = await createUser();
      const formData = new FormData();

      formData.set("title", "Nacrt objave");
      formData.set("slug", "nacrt-objave");
      formData.set("type", "obavijest");
      formData.set("body", "Tekst koji još nije javan.");

      const response = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(response).toBeInstanceOf(Response);
      const res = response as Response;

      expect(res.status).toBe(302);

      const stored = await prisma.post.findUnique({ where: { slug: "nacrt-objave" } });

      expect(stored?.status).toBe("draft");
      expect(res.headers.get("Location")).toBe(adminPostPreviewHref(stored!.id));
    });

    it("returns 400 with a slug field error when the slug is already taken", async () => {
      const { user } = await createUser();

      await createPost({ authorId: user.id, slug: "zauzet" });

      const formData = new FormData();

      formData.set("title", "Druga objava");
      formData.set("slug", "zauzet");
      formData.set("type", "obavijest");
      formData.set("body", "Tijelo.");

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(statusOf(result)).toBe(400);
      const body = payloadOf(result) as ConformReply;

      expect(body.result.error.slug?.[0]).toMatch(/zauzet/i);

      // No second row was inserted under the duplicate slug.
      const all = await prisma.post.findMany({ where: { slug: "zauzet" } });

      expect(all).toHaveLength(1);
    });

    it("derives the slug from the title when the slug follows the title", async () => {
      const { user } = await createUser();
      const formData = new FormData();

      formData.set("title", "Rahmetli Međedović (Salih) Adem");
      formData.set("slug", "");
      formData.set("slugSource", "title");
      formData.set("type", "smrtovnica");
      formData.set("body", "Tekst smrtovnice.");
      formData.set("publish", "on");

      const response = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect((response as Response).headers.get("Location")).toBe(
        postHref("rahmetli-medjedovic-adem"),
      );
    });

    it("adds a number to a slug derived from the title when that slug is taken", async () => {
      const { user } = await createUser();

      await createPost({ authorId: user.id, slug: "rahmetli-kadric-emina" });
      await createPost({ authorId: user.id, slug: "rahmetli-kadric-emina-2" });

      const formData = new FormData();

      formData.set("title", "Rahmetli Kadrić (Murat) Emina");
      formData.set("slug", "nesto-iz-preglednika");
      formData.set("slugSource", "title");
      formData.set("type", "smrtovnica");
      formData.set("body", "Tekst smrtovnice.");
      formData.set("publish", "on");

      const response = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect((response as Response).headers.get("Location")).toBe(
        postHref("rahmetli-kadric-emina-3"),
      );
    });

    it("rejects a title that is only the template start", async () => {
      const { user } = await createUser();
      const formData = new FormData();

      formData.set("title", "Rahmetli ");
      formData.set("slugSource", "title");
      formData.set("type", "smrtovnica");
      formData.set("body", "Tekst smrtovnice.");

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(statusOf(result)).toBe(400);
      expect((payloadOf(result) as ConformReply).result.error.title?.[0]).toBe("Dopunite naslov.");
    });

    it("returns 400 with field errors when input fails Zod validation", async () => {
      const { user } = await createUser();
      const formData = new FormData();

      formData.set("title", "ab"); // min 3
      formData.set("slug", "ok-slug");
      formData.set("type", "obavijest");
      formData.set("body", "Tekst.");

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(statusOf(result)).toBe(400);
      const body = payloadOf(result) as ConformReply;

      expect(body.result.error.title?.[0]).toMatch(/3 znaka/);
    });

    it("processes uploaded images through sharp and stores them as WebP rows", async () => {
      const { user } = await createUser();
      const formData = new FormData();

      formData.set("title", "Sa slikom");
      formData.set("slug", "sa-slikom");
      formData.set("type", "obavijest");
      formData.set("body", "Tekst sa slikom.");
      formData.append("images", tinyPngFile("a.png"));
      formData.append("newImageAltText", "  Džamija u Donjim Moštrama  ");

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(statusOf(result)).toBe(302);
      const post = await prisma.post.findUnique({
        where: { slug: "sa-slikom" },
        include: { images: true },
      });

      expect(post?.images).toHaveLength(1);
      expect(post?.images[0]?.contentType).toBe("image/webp");
      expect(post?.images[0]?.altText).toBe("Džamija u Donjim Moštrama");
      expect(post?.images[0]?.position).toBe(0);
      expect(post?.images[0]?.byteSize ?? 0).toBeGreaterThan(0);
    });

    it("attaches a youtube video", async () => {
      const { user } = await createUser();
      const formData = validPostFormData({ slug: "sa-videom" });

      formData.append("videoUrl", `https://www.youtube.com/watch?v=${VIDEO_ONE}`);

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(statusOf(result)).toBe(302);
      const post = await prisma.post.findUnique({
        where: { slug: "sa-videom" },
        include: { videos: true },
      });

      expect(post?.videos).toHaveLength(1);
      expect(post?.videos[0]).toMatchObject({
        provider: "youtube",
        providerId: VIDEO_ONE,
        position: 0,
        url: youtubeWatchUrl(VIDEO_ONE),
      });
    });

    it("attaches multiple videos in order", async () => {
      const { user } = await createUser();
      const formData = validPostFormData({ slug: "vise-videa" });

      for (const id of [VIDEO_ONE, VIDEO_TWO, VIDEO_THREE]) {
        formData.append("videoUrl", `https://www.youtube.com/watch?v=${id}`);
      }

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(statusOf(result)).toBe(302);
      const videos = await prisma.postVideo.findMany({
        where: { post: { slug: "vise-videa" } },
        orderBy: { position: "asc" },
      });

      expect(videos.map((video) => video.providerId)).toEqual([VIDEO_ONE, VIDEO_TWO, VIDEO_THREE]);
      expect(videos.map((video) => video.position)).toEqual([0, 1, 2]);
    });

    it("extracts the id from a youtu.be link", async () => {
      const { user } = await createUser();
      const formData = validPostFormData({ slug: "youtu-be-video" });

      formData.append("videoUrl", `https://youtu.be/${VIDEO_ONE}?si=abc`);

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(statusOf(result)).toBe(302);
      const video = await prisma.postVideo.findFirst({
        where: { post: { slug: "youtu-be-video" } },
      });

      expect(video?.providerId).toBe(VIDEO_ONE);
      expect(video?.url).toBe(youtubeWatchUrl(VIDEO_ONE));
    });

    it("dedupes the same video submitted twice", async () => {
      const { user } = await createUser();
      const formData = validPostFormData({ slug: "dupli-video" });

      formData.append("videoUrl", `https://www.youtube.com/watch?v=${VIDEO_ONE}`);
      formData.append("videoUrl", `https://youtu.be/${VIDEO_ONE}`);

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(statusOf(result)).toBe(302);
      const videos = await prisma.postVideo.findMany({
        where: { post: { slug: "dupli-video" } },
      });

      expect(videos).toHaveLength(1);
      expect(videos[0]?.providerId).toBe(VIDEO_ONE);
    });

    it("rejects more than MAX_VIDEOS_PER_POST", async () => {
      const { user } = await createUser();
      const formData = validPostFormData({ slug: "previse-videa" });

      for (const id of [VIDEO_ONE, VIDEO_TWO, VIDEO_THREE, VIDEO_FOUR]) {
        formData.append("videoUrl", `https://www.youtube.com/watch?v=${id}`);
      }

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(statusOf(result)).toBe(400);
      const body = payloadOf(result) as ConformReply;

      expect(body.result.error[""]?.[0]).toMatch(/najvi[sš]e/i);
      expect(body.result.error[""]?.[0]).toContain(String(MAX_VIDEOS_PER_POST));

      const stored = await prisma.post.findUnique({ where: { slug: "previse-videa" } });

      expect(stored).toBeNull();
    });

    it("rejects an invalid video link", async () => {
      const { user } = await createUser();
      const formData = validPostFormData({ slug: "neispravan-video" });

      formData.append("videoUrl", "https://vimeo.com/1");

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(statusOf(result)).toBe(400);
      const body = payloadOf(result) as ConformReply;

      expect(body.result.error[""]?.[0]).toMatch(/YouTube/);

      const stored = await prisma.post.findUnique({ where: { slug: "neispravan-video" } });

      expect(stored).toBeNull();
    });

    it("creates a post with both an image and a video", async () => {
      const { user } = await createUser();
      const formData = validPostFormData({ slug: "slika-i-video" });

      formData.append("images", tinyPngFile("a.png"));
      formData.append("videoUrl", `https://www.youtube.com/watch?v=${VIDEO_ONE}`);

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(statusOf(result)).toBe(302);
      const post = await prisma.post.findUnique({
        where: { slug: "slika-i-video" },
        include: { images: true, videos: true },
      });

      expect(post?.images).toHaveLength(1);
      expect(post?.videos).toHaveLength(1);
    });

    it("creates no video rows when none submitted", async () => {
      const { user } = await createUser();
      const formData = validPostFormData({ slug: "bez-videa" });

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(statusOf(result)).toBe(302);
      const post = await prisma.post.findUnique({
        where: { slug: "bez-videa" },
        include: { videos: true },
      });

      expect(post?.videos).toEqual([]);
    });

    it("rejects creates with more than MAX_IMAGES_PER_POST in one go", async () => {
      const { user } = await createUser();
      const formData = new FormData();

      formData.set("title", "Sa puno slika");
      formData.set("slug", "sa-puno-slika");
      formData.set("type", "obavijest");
      formData.set("body", "Tekst.");

      for (let i = 0; i < 4; i++) {
        formData.append("images", tinyPngFile(`img-${i}.png`));
      }

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "create",
      });

      expect(statusOf(result)).toBe(400);
      const body = payloadOf(result) as ConformReply;
      // Form-level errors are keyed under the empty string in conform's reply.
      const formError = body.result.error[""]?.[0] ?? "";

      expect(formError).toMatch(/najvi[sš]e/i);

      // The post itself was rolled back by the transaction.
      const stored = await prisma.post.findUnique({ where: { slug: "sa-puno-slika" } });

      expect(stored).toBeNull();
    });
  });

  describe("project", () => {
    it("moves a post into a project and out again", async () => {
      const { user } = await createUser();
      const project = await createProject();
      const post = await createPost({ slug: "novost", status: "published" });
      const linkedProject = () =>
        prisma.post.findUniqueOrThrow({ where: { id: post.id }, select: { projectId: true } });
      const formData = validPostFormData({ slug: "novost" });

      formData.set("id", post.id);
      formData.set("projectId", project.id);
      await save(formData, user.id, "update");
      expect(await linkedProject()).toEqual({ projectId: project.id });

      formData.set("projectId", "");
      await save(formData, user.id, "update");
      expect(await linkedProject()).toEqual({ projectId: null });
    });

    it("explains that the chosen project is gone", async () => {
      const { user } = await createUser();
      const formData = validPostFormData();

      formData.set("projectId", "obrisan-projekat");
      const result = await save(formData, user.id, "create");

      expect(statusOf(result)).toBe(400);
      expect(payloadOf(result)).toMatchObject({
        result: { error: { projectId: ["Projekat više ne postoji. Odaberite drugi."] } },
      });
      expect(await prisma.post.count()).toBe(0);
    });
  });

  describe("update", () => {
    it("updates the post and redirects to the new public URL", async () => {
      const { user } = await createUser();
      const post = await createPost({ authorId: user.id, title: "Stari", slug: "stari-slug" });
      const formData = new FormData();

      formData.set("id", post.id);
      formData.set("title", "Novi naslov");
      formData.set("slug", "novi-slug");
      formData.set("type", "hutba");
      formData.set("body", "Novi tekst.");
      formData.set("publish", "on");

      const response = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "update",
      });

      expect(response).toBeInstanceOf(Response);
      const res = response as Response;

      expect(res.status).toBe(302);
      expect(res.headers.get("Location")).toBe(postHref("novi-slug"));

      const stored = await prisma.post.findUnique({ where: { id: post.id } });

      expect(stored?.title).toBe("Novi naslov");
      expect(stored?.slug).toBe("novi-slug");
      expect(stored?.type).toBe("hutba");
      expect(stored?.status).toBe("published");
    });

    it("can publish an existing draft from the edit form", async () => {
      const { user } = await createUser();
      const post = await createPost({
        authorId: user.id,
        title: "Nacrt",
        slug: "nacrt",
        status: "draft",
        publishedAt: new Date("2026-04-01T10:00:00Z"),
      });
      const formData = new FormData();

      formData.set("id", post.id);
      formData.set("title", "Objavljen nacrt");
      formData.set("slug", "objavljen-nacrt");
      formData.set("type", "obavijest");
      formData.set("body", "Spremno za javnost.");
      formData.set("publish", "on");

      const response = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "update",
      });

      expect(response).toBeInstanceOf(Response);
      expect((response as Response).headers.get("Location")).toBe(postHref("objavljen-nacrt"));

      const stored = await prisma.post.findUnique({ where: { id: post.id } });

      expect(stored?.status).toBe("published");
      expect(stored?.publishedAt.getTime()).toBeGreaterThan(post.publishedAt.getTime());
    });

    it("cancels unfinished notification work when unpublishing from the edit form", async () => {
      const { user } = await createUser();
      const post = await createPost({
        authorId: user.id,
        status: "published",
      });
      const notification = await prisma.pushNotification.create({
        data: {
          sourceId: post.id,
          category: "news",
          source: "post",
          decisionKey: "posts:" + post.id,
          status: "pending",
          titleSnapshot: post.title,
          resolverPathSnapshot: `/objave/otvori/${post.id}`,
          deadlineAt: new Date(Date.now() + 60_000),
        },
      });
      const delivery = await prisma.pushDelivery.create({
        data: {
          notificationId: notification.id,
          endpointHashSnapshot: `v1:${"a".repeat(43)}`,
        },
      });
      const formData = new FormData();

      formData.set("id", post.id);
      formData.set("title", post.title);
      formData.set("slug", post.slug);
      formData.set("type", post.type);
      formData.set("body", post.body);
      formData.set("notifyOnPublish", "on");

      const response = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "update",
      });

      expect(statusOf(response)).toBe(302);
      await expect(prisma.post.findUnique({ where: { id: post.id } })).resolves.toMatchObject({
        status: "draft",
      });
      const storedNotification = await prisma.pushNotification.findUnique({
        where: { id: notification.id },
      });
      const storedDelivery = await prisma.pushDelivery.findUnique({
        where: { id: delivery.id },
      });

      expect(storedNotification?.status).toBe("cancelled");
      expect(storedNotification?.cancelledAt).toBeInstanceOf(Date);
      expect(storedDelivery?.status).toBe("cancelled");
      expect(storedDelivery?.cancelledAt).toBeInstanceOf(Date);
    });

    it("allows keeping the same slug when other fields change", async () => {
      const { user } = await createUser();
      const post = await createPost({ authorId: user.id, slug: "moj-slug", title: "Old" });
      const formData = new FormData();

      formData.set("id", post.id);
      formData.set("title", "New title");
      formData.set("slug", "moj-slug");
      formData.set("type", post.type);
      formData.set("body", post.body);

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "update",
      });

      expect(statusOf(result)).toBe(302);
      const stored = await prisma.post.findUnique({ where: { id: post.id } });

      expect(stored?.title).toBe("New title");
    });

    it("updates existing image alt text from the edit form", async () => {
      const { user } = await createUser();
      const post = await createPost({ authorId: user.id });
      const image = await prisma.postImage.create({
        data: {
          postId: post.id,
          contentType: "image/webp",
          altText: "Stari opis",
          data: new Uint8Array([1]),
          byteSize: 1,
          position: 0,
        },
      });

      const formData = new FormData();

      formData.set("id", post.id);
      formData.set("title", post.title);
      formData.set("slug", post.slug);
      formData.set("type", post.type);
      formData.set("body", post.body);
      formData.set(`imageAltText:${image.id}`, "  Novi opis slike  ");

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "update",
      });

      expect(statusOf(result)).toBe(302);
      const stored = await prisma.postImage.findUnique({ where: { id: image.id } });

      expect(stored?.altText).toBe("Novi opis slike");
    });

    it("adds videos to a post that had none", async () => {
      const { user } = await createUser();
      const post = await createPost({ authorId: user.id });
      const formData = new FormData();

      formData.set("id", post.id);
      formData.set("title", post.title);
      formData.set("slug", post.slug);
      formData.set("type", post.type);
      formData.set("body", post.body);
      formData.append("videoUrl", `https://www.youtube.com/watch?v=${VIDEO_ONE}`);
      formData.append("videoUrl", `https://youtu.be/${VIDEO_TWO}`);

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "update",
      });

      expect(statusOf(result)).toBe(302);
      const videos = await prisma.postVideo.findMany({
        where: { postId: post.id },
        orderBy: { position: "asc" },
      });

      expect(videos.map((video) => video.providerId)).toEqual([VIDEO_ONE, VIDEO_TWO]);
      expect(videos.map((video) => video.position)).toEqual([0, 1]);
    });

    it("replaces existing videos", async () => {
      const { user } = await createUser();
      const post = await createPost({ authorId: user.id });

      await prisma.postVideo.createMany({
        data: [
          {
            postId: post.id,
            provider: "youtube",
            providerId: VIDEO_ONE,
            url: youtubeWatchUrl(VIDEO_ONE),
            position: 0,
          },
          {
            postId: post.id,
            provider: "youtube",
            providerId: VIDEO_TWO,
            url: youtubeWatchUrl(VIDEO_TWO),
            position: 1,
          },
        ],
      });
      const formData = new FormData();

      formData.set("id", post.id);
      formData.set("title", post.title);
      formData.set("slug", post.slug);
      formData.set("type", post.type);
      formData.set("body", post.body);
      formData.append("videoUrl", `https://www.youtube.com/watch?v=${VIDEO_THREE}`);

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "update",
      });

      expect(statusOf(result)).toBe(302);
      const videos = await prisma.postVideo.findMany({ where: { postId: post.id } });

      expect(videos).toHaveLength(1);
      expect(videos[0]).toMatchObject({
        providerId: VIDEO_THREE,
        position: 0,
        url: youtubeWatchUrl(VIDEO_THREE),
      });
    });

    it("removes all videos when none submitted", async () => {
      const { user } = await createUser();
      const post = await createPost({ authorId: user.id });

      await prisma.postVideo.createMany({
        data: [
          {
            postId: post.id,
            provider: "youtube",
            providerId: VIDEO_ONE,
            url: youtubeWatchUrl(VIDEO_ONE),
            position: 0,
          },
          {
            postId: post.id,
            provider: "youtube",
            providerId: VIDEO_TWO,
            url: youtubeWatchUrl(VIDEO_TWO),
            position: 1,
          },
        ],
      });
      const formData = new FormData();

      formData.set("id", post.id);
      formData.set("title", post.title);
      formData.set("slug", post.slug);
      formData.set("type", post.type);
      formData.set("body", post.body);

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "update",
      });

      expect(statusOf(result)).toBe(302);
      await expect(prisma.postVideo.count({ where: { postId: post.id } })).resolves.toBe(0);
    });

    it("keeps images intact when only videos change", async () => {
      const { user } = await createUser();
      const post = await createPost({ authorId: user.id });
      const image = await prisma.postImage.create({
        data: {
          postId: post.id,
          contentType: "image/webp",
          altText: "Postojeca slika",
          data: new Uint8Array([1]),
          byteSize: 1,
          position: 0,
        },
      });

      await prisma.postVideo.create({
        data: {
          postId: post.id,
          provider: "youtube",
          providerId: VIDEO_ONE,
          url: youtubeWatchUrl(VIDEO_ONE),
          position: 0,
        },
      });
      const formData = new FormData();

      formData.set("id", post.id);
      formData.set("title", post.title);
      formData.set("slug", post.slug);
      formData.set("type", post.type);
      formData.set("body", post.body);
      formData.append("videoUrl", `https://www.youtube.com/watch?v=${VIDEO_TWO}`);

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "update",
      });

      expect(statusOf(result)).toBe(302);
      const storedImage = await prisma.postImage.findUnique({ where: { id: image.id } });

      expect(storedImage).toMatchObject({
        id: image.id,
        postId: post.id,
        altText: "Postojeca slika",
        position: 0,
      });
      const videos = await prisma.postVideo.findMany({ where: { postId: post.id } });

      expect(videos.map((video) => video.providerId)).toEqual([VIDEO_TWO]);
    });

    it("adds a new image after the ones that stay, so the cover does not change", async () => {
      const { user } = await createUser();
      const post = await createPost({ authorId: user.id, slug: "galerija" });

      // Deleting the first three of four images leaves the last one in its old place.
      await prisma.postImage.create({
        data: {
          postId: post.id,
          contentType: "image/webp",
          altText: "Postojeća",
          data: new Uint8Array([1]),
          byteSize: 1,
          position: 3,
        },
      });
      const formData = validPostFormData({ slug: "galerija" });

      formData.set("id", post.id);
      formData.append("images", tinyPngFile("nova.png"));
      formData.append("newImageAltText", "Nova");

      expect(statusOf(await save(formData, user.id, "update"))).toBe(302);
      const images = await prisma.postImage.findMany({
        where: { postId: post.id },
        orderBy: { position: "asc" },
        select: { altText: true },
      });

      expect(images).toEqual([{ altText: "Postojeća" }, { altText: "Nova" }]);
    });

    it("keeps the typed text when someone else deleted the post meanwhile", async () => {
      const { user } = await createUser();
      const post = await createPost({ authorId: user.id });
      const formData = new FormData();

      formData.set("id", post.id);
      formData.set("title", "Novi naslov");
      formData.set("slug", "novi-naslov");
      formData.set("type", post.type);
      formData.set("body", "Dugo pisan tekst.");
      await prisma.post.delete({ where: { id: post.id } });

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "update",
      });

      expect(statusOf(result)).toBe(400);
      expect(payloadOf(result)).toMatchObject({
        result: {
          initialValue: { title: "Novi naslov", body: "Dugo pisan tekst." },
          error: {
            "": [
              "Neko je u međuvremenu obrisao ovu objavu, pa izmjene nisu sačuvane. Kopirajte tekst ako vam treba.",
            ],
          },
        },
      });
      expect(await prisma.post.count()).toBe(0);
    });

    it("rejects updates that would steal another post's slug", async () => {
      const { user } = await createUser();
      const a = await createPost({ authorId: user.id, slug: "prvi" });

      await createPost({ authorId: user.id, slug: "drugi" });

      const formData = new FormData();

      formData.set("id", a.id);
      formData.set("title", a.title);
      formData.set("slug", "drugi");
      formData.set("type", a.type);
      formData.set("body", a.body);

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "update",
      });

      expect(statusOf(result)).toBe(400);
      const body = payloadOf(result) as ConformReply;

      expect(body.result.error.slug?.[0]).toMatch(/zauzet/i);

      // Original slug is preserved on the updated post.
      const stored = await prisma.post.findUnique({ where: { id: a.id } });

      expect(stored?.slug).toBe("prvi");
    });

    it("rolls back the post when an image insert pushes past the per-post cap", async () => {
      const { user } = await createUser();
      const post = await createPost({ authorId: user.id });

      await prisma.postImage.createMany({
        data: [
          {
            postId: post.id,
            contentType: "image/webp",
            data: new Uint8Array([1]),
            byteSize: 1,
            position: 0,
          },
          {
            postId: post.id,
            contentType: "image/webp",
            data: new Uint8Array([2]),
            byteSize: 1,
            position: 1,
          },
        ],
      });

      const formData = new FormData();

      formData.set("id", post.id);
      formData.set("title", post.title);
      formData.set("slug", post.slug);
      formData.set("type", post.type);
      formData.set("body", post.body);
      formData.append("images", tinyPngFile("a.png"));
      formData.append("images", tinyPngFile("b.png"));

      const result = await createOrUpdatePostFromForm({
        formData,
        authorId: user.id,
        intent: "update",
      });

      expect(statusOf(result)).toBe(400);
      const remaining = await prisma.postImage.count({ where: { postId: post.id } });

      expect(remaining).toBe(2); // none of the new images committed
    });

    it("requires an id in the form data when updating", async () => {
      const { user } = await createUser();
      const formData = new FormData();

      formData.set("title", "Naslov");
      formData.set("slug", "naslov");
      formData.set("type", "obavijest");
      formData.set("body", "Tekst.");
      // intentionally no id

      await expect(
        createOrUpdatePostFromForm({
          formData,
          authorId: user.id,
          intent: "update",
        }),
      ).rejects.toBeInstanceOf(Response);
    });
  });
});

it("records one publication decision when the same new-post form is submitted twice", async () => {
  const { user } = await createUser();
  const formData = validPostFormData();

  formData.set("slugSource", "title");
  formData.set("notifyOnPublish", "on");
  formData.set("createId", "baf1404e-1358-49a9-aa44-9b4c2126ede6");

  const publish = () =>
    createOrUpdatePostFromForm({
      formData,
      authorId: user.id,
      intent: "create",
    });

  expect(statusOf(await publish())).toBe(302);
  expect(statusOf(await publish())).toBe(302);
  expect(await prisma.pushNotification.count()).toBe(1);
  expect(await prisma.post.count()).toBe(1);

  formData.set("createId", "ce694491-2df5-42c2-895e-ca797d90ef87");
  expect(statusOf(await publish())).toBe(302);
  expect(await prisma.pushNotification.count()).toBe(2);
  expect(await prisma.post.count()).toBe(2);
});
