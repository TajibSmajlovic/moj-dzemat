import { href } from "react-router";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { postHref, postImageHref } from "#app/features/posts/post-routes";
import { DAY_SECONDS } from "#app/lib/time";
import { loader as publicHomeLoader } from "#app/routes/_public._index";
import { loader as publicPostLoader } from "#app/routes/_public.objave.$slug";
import { loader as sitemapLoader } from "#app/routes/sitemap[.]xml";
import { loader as imageLoader } from "#app/routes/slike.$id";
import { prisma } from "#app/server/db.server";

import {
  createCommunityInfo,
  createContact,
  createPost,
  createQuestion,
  createUser,
} from "../../factories";
import { callLoader, testUrl } from "../../helpers/route";
import { sessionCookieFor } from "../../helpers/session";

const callHomeLoader = () => callLoader(publicHomeLoader, { url: testUrl(href("/")) });

const callPostLoader = (slug: string) =>
  callLoader(publicPostLoader, {
    url: `http://localhost${postHref(slug)}`,
    params: { slug },
    pattern: "/objave/:slug",
  });

const callImageLoader = (id: string, cookie?: string) =>
  callLoader(imageLoader, {
    url: `http://localhost${postImageHref(id)}`,
    params: { id },
    pattern: "/slike/:id",
    cookie,
  });

const septemberMorning = (day: number) => new Date(Date.UTC(2026, 8, day, 10));

const homepage = async () => {
  const { featured, posts } = await callHomeLoader();

  return {
    featured: featured.map((post) => post.slug),
    posts: posts.map((post) => post.slug),
    pinned: posts.filter((post) => post.pinned).map((post) => post.slug),
  };
};

describe("public post visibility", () => {
  it("shows published posts and hides drafts from the homepage", async () => {
    const { user } = await createUser();

    await createPost({
      authorId: user.id,
      title: "Javna objava",
      slug: "javna-objava",
      status: "published",
      featured: true,
    });
    await createPost({
      authorId: user.id,
      title: "Sakriven nacrt",
      slug: "sakriven-nacrt",
      status: "draft",
      featured: true,
    });

    const result = await callHomeLoader();

    expect(result.posts.map((post) => post.title)).toContain("Javna objava");
    expect(result.posts.map((post) => post.title)).not.toContain("Sakriven nacrt");
    expect(result.featured.map((post) => post.title)).toEqual(["Javna objava"]);
  });

  it("returns the latest public Q&A preview on the homepage", async () => {
    const base = Date.parse("2026-05-20T12:00:00.000Z");

    for (let index = 0; index < 7; index += 1) {
      await createQuestion({
        question: `Javno pitanje ${index + 1}?`,
        answer: `Javni odgovor ${index + 1}.`,
        answeredAt: new Date(base - index * 60_000),
      });
    }

    await createQuestion({
      question: "Sakriveno pitanje?",
      answer: "Sakriven odgovor.",
      isHidden: true,
      answeredAt: new Date("2026-05-21T12:00:00.000Z"),
    });
    await createQuestion({ question: "Pitanje koje još čeka odgovor?" });

    const result = await callHomeLoader();

    expect(result.qaPreview).toHaveLength(5);
    expect(result.qaPreview.map((question) => question.question)).toEqual([
      "Javno pitanje 1?",
      "Javno pitanje 2?",
      "Javno pitanje 3?",
      "Javno pitanje 4?",
      "Javno pitanje 5?",
    ]);
  });

  it("redacts hidden community info from the homepage loader", async () => {
    await createCommunityInfo({
      showAbout: false,
      showContact: false,
      showBank: false,
    });
    await createContact({ onContactPage: false });

    const result = await callHomeLoader();

    expect(result.communityInfo).toMatchObject({
      aboutText: null,
      contactEmail: null,
      bankAccount: null,
      contacts: [],
    });
  });

  it("orders public posts by published date after pinned status", async () => {
    const { user } = await createUser();

    await createPost({
      authorId: user.id,
      title: "Recently created, older publish date",
      slug: "older-published",
      status: "published",
      createdAt: new Date("2026-05-02T10:00:00Z"),
      publishedAt: new Date("2026-04-15T10:00:00Z"),
    });
    await createPost({
      authorId: user.id,
      title: "Older draft, newly published",
      slug: "newly-published",
      status: "published",
      createdAt: new Date("2026-04-01T10:00:00Z"),
      publishedAt: new Date("2026-05-01T10:00:00Z"),
    });

    const result = await callHomeLoader();

    expect(result.posts.map((post) => post.slug)).toEqual(["newly-published", "older-published"]);
  });

  describe("highlights with a last day", () => {
    const september13 = new Date("2026-09-13T00:00:00Z");
    const lastSecond = new Date("2026-09-13T21:59:59Z");
    const midnight = new Date("2026-09-13T22:00:00Z");

    beforeEach(async () => {
      vi.useFakeTimers({ toFake: ["Date"], now: lastSecond });

      await createPost({ slug: "nova", publishedAt: septemberMorning(12) });
      await createPost({
        slug: "samo-istaknuta",
        publishedAt: septemberMorning(4),
        featured: true,
        featuredUntil: september13,
      });
      await createPost({
        slug: "samo-na-vrhu",
        publishedAt: septemberMorning(3),
        pinned: true,
        pinnedUntil: september13,
      });
      await createPost({
        slug: "istaknuta-i-na-vrhu",
        publishedAt: septemberMorning(2),
        featured: true,
        featuredUntil: september13,
        pinned: true,
        pinnedUntil: september13,
      });
      await createPost({
        slug: "bez-roka",
        publishedAt: septemberMorning(1),
        featured: true,
        pinned: true,
      });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("keeps them through the whole last day", async () => {
      await expect(homepage()).resolves.toEqual({
        featured: ["istaknuta-i-na-vrhu", "bez-roka", "samo-istaknuta"],
        posts: ["samo-na-vrhu", "istaknuta-i-na-vrhu", "bez-roka", "nova", "samo-istaknuta"],
        pinned: ["samo-na-vrhu", "istaknuta-i-na-vrhu", "bez-roka"],
      });
    });

    it("returns the posts to date order at midnight and leaves everything else alone", async () => {
      const before = await prisma.post.findMany({ orderBy: { slug: "asc" } });

      vi.setSystemTime(midnight);

      await expect(homepage()).resolves.toEqual({
        featured: ["bez-roka"],
        posts: ["bez-roka", "nova", "samo-istaknuta", "samo-na-vrhu", "istaknuta-i-na-vrhu"],
        pinned: ["bez-roka"],
      });

      const { post } = await callPostLoader("istaknuta-i-na-vrhu");

      expect(post).toMatchObject({ slug: "istaknuta-i-na-vrhu", pinned: false });
      await expect(prisma.post.findMany({ orderBy: { slug: "asc" } })).resolves.toEqual(before);
    });
  });

  it("returns 404 for a draft on the public detail route", async () => {
    const { user } = await createUser();

    await createPost({
      authorId: user.id,
      title: "Sakriven nacrt",
      slug: "sakriven-nacrt",
      status: "draft",
    });

    try {
      await callPostLoader("sakriven-nacrt");
      throw new Error("Expected draft post detail to throw.");
    } catch (error) {
      expect(error).toBeInstanceOf(Response);
      expect((error as Response).status).toBe(404);
    }
  });

  it("omits drafts from the sitemap", async () => {
    const { user } = await createUser();

    await createPost({ authorId: user.id, slug: "javna-objava", status: "published" });
    await createPost({ authorId: user.id, slug: "sakriven-nacrt", status: "draft" });

    const response = await sitemapLoader();
    const body = await response.text();

    expect(body).toContain(postHref("javna-objava"));
    expect(body).not.toContain(postHref("sakriven-nacrt"));
  });

  it("includes only published post images in the image sitemap", async () => {
    const { user } = await createUser();
    const published = await createPost({
      authorId: user.id,
      slug: "javna-objava-sa-slikom",
      status: "published",
    });
    const draft = await createPost({
      authorId: user.id,
      slug: "sakriven-nacrt-sa-slikom",
      status: "draft",
    });
    const publishedImage = await prisma.postImage.create({
      data: {
        postId: published.id,
        contentType: "image/webp",
        data: Buffer.from([1, 2, 3]),
        byteSize: 3,
      },
    });
    const draftImage = await prisma.postImage.create({
      data: {
        postId: draft.id,
        contentType: "image/webp",
        data: Buffer.from([1, 2, 3]),
        byteSize: 3,
      },
    });

    const response = await sitemapLoader();
    const body = await response.text();

    expect(body).toContain('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"');
    expect(body).toContain(postHref("javna-objava-sa-slikom"));
    expect(body).toContain(`/slike/${publishedImage.id}`);
    expect(body).not.toContain(postHref("sakriven-nacrt-sa-slikom"));
    expect(body).not.toContain(draftImage.id);
  });

  it("does not serve draft images publicly", async () => {
    const { user } = await createUser();
    const draft = await createPost({ authorId: user.id, status: "draft" });
    const published = await createPost({ authorId: user.id, status: "published" });
    const draftImage = await prisma.postImage.create({
      data: {
        postId: draft.id,
        contentType: "image/webp",
        data: Buffer.from([1, 2, 3]),
        byteSize: 3,
      },
    });
    const publishedImage = await prisma.postImage.create({
      data: {
        postId: published.id,
        contentType: "image/webp",
        data: Buffer.from([1, 2, 3]),
        byteSize: 3,
      },
    });

    const publishedResponse = await callImageLoader(publishedImage.id);

    expect(publishedResponse.status).toBe(200);
    expect(publishedResponse.headers.get("Cache-Control")).toBe(
      `public, max-age=${365 * DAY_SECONDS}, immutable`,
    );

    try {
      await callImageLoader(draftImage.id);
      throw new Error("Expected draft image to throw.");
    } catch (error) {
      expect(error).toBeInstanceOf(Response);
      expect((error as Response).status).toBe(404);
    }

    const draftAdminResponse = await callImageLoader(
      draftImage.id,
      await sessionCookieFor(user.id),
    );

    expect(draftAdminResponse.status).toBe(200);
    expect(draftAdminResponse.headers.get("Cache-Control")).toBe("private, no-store");
  });
});
