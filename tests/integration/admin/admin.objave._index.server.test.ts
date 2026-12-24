import { href } from "react-router";

import { beforeEach, describe, expect, it } from "vitest";

import { adminPostsPageHref } from "#app/features/posts/post-routes";
import { ADMIN_POSTS_PAGE_SIZE } from "#app/lib/pagination";
import {
  action as adminPostsAction,
  loader as adminPostsLoader,
} from "#app/routes/admin.objave._index";
import { prisma } from "#app/server/db.server";

import { createPost } from "../../factories";
import { expectData, statusOf } from "../../helpers/action-result";
import { createAdminSession, type AdminRouteContext } from "../../helpers/auth";
import { callAction as runAction, callLoader as runLoader, testUrl } from "../../helpers/route";

const ENDPOINT = testUrl(href("/admin/objave"));

const callLoader = (url: string, context: AdminRouteContext) =>
  runLoader(adminPostsLoader, { url, context });

const callAction = (formData: FormData, context: AdminRouteContext) =>
  runAction(adminPostsAction, { url: ENDPOINT, formData, context });

async function createOrderedPosts(authorId: string, count: number) {
  const base = Date.parse("2026-04-22T12:00:00Z");
  const posts = [];

  for (let index = 0; index < count; index += 1) {
    const timestamp = new Date(base - index * 60_000);

    posts.push(
      await createPost({
        authorId,
        title: `Objava ${index + 1}`,
        slug: `objava-${index + 1}`,
        publishedAt: timestamp,
        createdAt: timestamp,
      }),
    );
  }

  return posts;
}

function highlight(context: AdminRouteContext, intent: string, id: string, lastDay?: string) {
  const formData = new FormData();

  formData.set("intent", intent);
  formData.set("id", id);
  if (lastDay !== undefined) formData.set("lastDay", lastDay);

  return callAction(formData, context);
}

const storedHighlights = (id: string) =>
  prisma.post.findUniqueOrThrow({
    where: { id },
    select: { featured: true, featuredUntil: true, pinned: true, pinnedUntil: true },
  });

describe("admin posts list route", () => {
  let userId: string;
  let context: AdminRouteContext;

  beforeEach(async () => {
    const { user, context: adminContext } = await createAdminSession();

    userId = user.id;
    context = adminContext;
  });

  describe("loader", () => {
    it("returns the first page with pinned posts first and pagination metadata", async () => {
      await createPost({
        authorId: userId,
        title: "Zakačena objava",
        slug: "zakacena-objava",
        pinned: true,
        publishedAt: new Date("2026-04-01T10:00:00Z"),
        createdAt: new Date("2026-04-01T10:00:00Z"),
      });
      await createOrderedPosts(userId, ADMIN_POSTS_PAGE_SIZE);

      const result = expectData(await callLoader(ENDPOINT, context));

      expect(result.pagination).toMatchObject({
        page: 1,
        totalItems: ADMIN_POSTS_PAGE_SIZE + 1,
        totalPages: 2,
        rangeStart: 1,
        rangeEnd: ADMIN_POSTS_PAGE_SIZE,
      });
      expect(result.posts).toHaveLength(ADMIN_POSTS_PAGE_SIZE);
      expect(result.posts[0]).toMatchObject({
        title: "Zakačena objava",
        pinned: { lastDay: null },
      });
      expect(result.posts[0]?.status).toBe("published");
      expect(result.posts[1]?.title).toBe("Objava 1");
      expect(result.posts.at(-1)?.title).toBe(`Objava ${ADMIN_POSTS_PAGE_SIZE - 1}`);
    });

    it("includes draft posts in the admin list", async () => {
      await createPost({
        authorId: userId,
        title: "Sakriven nacrt",
        slug: "sakriven-nacrt",
        status: "draft",
      });

      const result = expectData(await callLoader(ENDPOINT, context));

      expect(result.posts).toHaveLength(1);
      expect(result.posts[0]).toMatchObject({ title: "Sakriven nacrt", status: "draft" });
    });

    it("returns the later page slice for the requested page", async () => {
      const totalItems = ADMIN_POSTS_PAGE_SIZE + 5;

      await createOrderedPosts(userId, totalItems);

      const result = expectData(await callLoader(`${ENDPOINT}?page=2`, context));

      expect(result.pagination).toMatchObject({
        page: 2,
        totalItems,
        totalPages: 2,
        rangeStart: ADMIN_POSTS_PAGE_SIZE + 1,
        rangeEnd: totalItems,
      });
      expect(result.posts).toHaveLength(5);
      expect(result.posts.map((post) => post.title)).toEqual([
        `Objava ${ADMIN_POSTS_PAGE_SIZE + 1}`,
        `Objava ${ADMIN_POSTS_PAGE_SIZE + 2}`,
        `Objava ${ADMIN_POSTS_PAGE_SIZE + 3}`,
        `Objava ${ADMIN_POSTS_PAGE_SIZE + 4}`,
        `Objava ${ADMIN_POSTS_PAGE_SIZE + 5}`,
      ]);
    });

    it("treats invalid page params as page 1", async () => {
      await createOrderedPosts(userId, 3);

      const result = expectData(await callLoader(`${ENDPOINT}?page=banana`, context));

      expect(result.pagination.page).toBe(1);
      expect(result.posts.map((post) => post.title)).toEqual(["Objava 1", "Objava 2", "Objava 3"]);
    });

    it("redirects out-of-range pages to the last valid page", async () => {
      await createOrderedPosts(userId, ADMIN_POSTS_PAGE_SIZE + 5);

      const result = await callLoader(`${ENDPOINT}?page=9`, context);

      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get("Location")).toBe(adminPostsPageHref(2));
    });

    it("lists running pins once across pages and leaves expired pins in date order", async () => {
      const posts = await createOrderedPosts(userId, ADMIN_POSTS_PAGE_SIZE + 2);
      const [running, expired] = posts.slice(-2);

      await prisma.post.update({ where: { id: running!.id }, data: { pinned: true } });
      await prisma.post.update({
        where: { id: expired!.id },
        data: { pinned: true, pinnedUntil: new Date("2026-01-10T00:00:00Z") },
      });

      const first = expectData(await callLoader(ENDPOINT, context));
      const second = expectData(await callLoader(testUrl(adminPostsPageHref(2)), context));
      const titles = posts.map((post) => post.title);

      expect([...first.posts, ...second.posts].map((post) => post.title)).toEqual([
        running!.title,
        ...titles.slice(0, -2),
        expired!.title,
      ]);
      expect(second.posts.at(-1)?.pinned).toBeNull();
    });

    it("returns empty results and safe pagination metadata when there are no posts", async () => {
      const result = expectData(await callLoader(ENDPOINT, context));

      expect(result.posts).toEqual([]);
      expect(result.pagination).toMatchObject({
        page: 1,
        totalItems: 0,
        totalPages: 0,
        rangeStart: 0,
        rangeEnd: 0,
      });
    });
  });

  describe("action", () => {
    it("turns each highlight on with its own last day and off again", async () => {
      const posts = await createOrderedPosts(userId, ADMIN_POSTS_PAGE_SIZE + 1);
      const { id } = posts.at(-1)!;

      await expect(highlight(context, "feature", id, "2030-09-13")).resolves.toMatchObject({
        toast: { description: "Objava je istaknuta do 13.09.2030." },
      });
      await expect(highlight(context, "pin", id, "none")).resolves.toMatchObject({
        toast: { description: "Objava je na vrhu bez roka." },
      });
      await expect(storedHighlights(id)).resolves.toEqual({
        featured: true,
        featuredUntil: new Date("2030-09-13T00:00:00Z"),
        pinned: true,
        pinnedUntil: null,
      });

      await highlight(context, "unfeature", id);
      await expect(storedHighlights(id)).resolves.toEqual({
        featured: false,
        featuredUntil: null,
        pinned: true,
        pinnedUntil: null,
      });
    });

    it("keeps the post as it was when the last day is missing or has passed", async () => {
      const { id } = await createPost({ authorId: userId });

      for (const lastDay of [undefined, "", "2020-01-01"]) {
        expect(statusOf(await highlight(context, "feature", id, lastDay))).toBe(400);
      }

      await expect(storedHighlights(id)).resolves.toMatchObject({ featured: false });
    });

    it("turns an expired highlight on again without bringing back the other one", async () => {
      const { id } = await createPost({
        authorId: userId,
        featured: true,
        featuredUntil: new Date("2026-01-10T00:00:00Z"),
        pinned: true,
        pinnedUntil: new Date("2026-01-10T00:00:00Z"),
      });

      await highlight(context, "feature", id, "2030-09-13");

      const { posts } = expectData(await callLoader(ENDPOINT, context));

      expect(posts[0]).toMatchObject({
        featured: { lastDay: new Date("2030-09-13T00:00:00Z") },
        pinned: null,
      });
    });

    it("says that the post is gone when someone else deleted it before the choice", async () => {
      const { id } = await createPost({ authorId: userId });

      await prisma.post.delete({ where: { id } });

      for (const intent of ["feature", "pin", "unfeature", "unpin"]) {
        await expect(highlight(context, intent, id, "none")).resolves.toMatchObject({
          toast: { type: "error", description: "Objava više ne postoji." },
        });
      }
    });

    it("publishes and unpublishes posts", async () => {
      const draft = await createPost({
        authorId: userId,
        status: "draft",
        publishedAt: new Date("2026-04-01T10:00:00Z"),
      });

      const publish = new FormData();

      publish.set("intent", "publish");
      publish.set("id", draft.id);

      const publishResult = await callAction(publish, context);

      expect(publishResult).toMatchObject({ ok: true });
      const publishedPost = await prisma.post.findUnique({ where: { id: draft.id } });

      expect(publishedPost?.status).toBe("published");
      expect(publishedPost?.publishedAt.getTime()).toBeGreaterThan(draft.publishedAt.getTime());

      const unpublish = new FormData();

      unpublish.set("intent", "hide");
      unpublish.set("id", draft.id);

      const unpublishResult = await callAction(unpublish, context);

      expect(unpublishResult).toMatchObject({ ok: true });
      const hiddenPost = await prisma.post.findUnique({ where: { id: draft.id } });

      expect(hiddenPost?.status).toBe("draft");
    });

    it("changes nothing when a second editor makes the same choice", async () => {
      const post = await createPost({
        authorId: userId,
        status: "published",
        publishedAt: new Date("2026-04-01T10:00:00Z"),
      });

      const choose = async (intent: "publish" | "hide") => {
        const formData = new FormData();

        formData.set("intent", intent);
        formData.set("id", post.id);
        await callAction(formData, context);

        return prisma.post.findUnique({
          where: { id: post.id },
          select: { status: true, publishedAt: true },
        });
      };

      const { publishedAt } = post;

      expect(await choose("publish")).toEqual({ status: "published", publishedAt });
      expect(await choose("hide")).toEqual({ status: "draft", publishedAt });
      expect(await choose("hide")).toEqual({ status: "draft", publishedAt });
    });

    it("keeps the delete action working on paginated results and falls back from an empty last page", async () => {
      const posts = await createOrderedPosts(userId, ADMIN_POSTS_PAGE_SIZE + 1);
      const target = posts.at(-1)!;

      const beforeDelete = expectData(await callLoader(`${ENDPOINT}?page=2`, context));

      expect(beforeDelete.posts.map((post) => post.id)).toEqual([target.id]);

      const formData = new FormData();

      formData.set("intent", "delete");
      formData.set("id", target.id);

      const actionResult = await callAction(formData, context);

      expect(actionResult).toMatchObject({ ok: true });
      expect(await prisma.post.findUnique({ where: { id: target.id } })).toBeNull();

      const afterDelete = await callLoader(`${ENDPOINT}?page=2`, context);

      expect(afterDelete).toBeInstanceOf(Response);
      expect((afterDelete as Response).status).toBe(302);
      expect((afterDelete as Response).headers.get("Location")).toBe(href("/admin/objave"));
    });

    it("confirms the deletion also when someone else already deleted the post", async () => {
      const [post] = await createOrderedPosts(userId, 1);

      const deletePost = () => {
        const formData = new FormData();

        formData.set("intent", "delete");
        formData.set("id", post!.id);

        return callAction(formData, context);
      };

      expect(await deletePost()).toMatchObject({
        toast: { description: 'Objava "Objava 1" obrisana.' },
      });
      expect(await deletePost()).toMatchObject({ toast: { description: "Objava je obrisana." } });
    });
  });
});
