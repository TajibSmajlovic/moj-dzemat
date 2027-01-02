import { href } from "react-router";

import { beforeEach, describe, expect, it } from "vitest";

import { invalidateCommunityInfo } from "#app/features/contact/contact.server";
import { loader as layoutLoader } from "#app/routes/_public";
import { loader as homeLoader } from "#app/routes/_public._index";
import { loader as postLoader } from "#app/routes/_public.objave.$slug";
import { loader as listLoader } from "#app/routes/_public.projekti._index";
import { loader as projectLoader } from "#app/routes/_public.projekti.$slug";
import { loader as previewLoader } from "#app/routes/admin.projekti.$id_.pregled";
import {
  action as postsAction,
  loader as postsLoader,
} from "#app/routes/admin.projekti.$id.novosti";
import { loader as sitemapLoader } from "#app/routes/sitemap[.]xml";
import { loader as postPhotoLoader } from "#app/routes/slike.$id";
import { loader as photoLoader } from "#app/routes/slike.projekat.$id";
import { prisma } from "#app/server/db.server";

import {
  createCommunityInfo,
  createPost,
  createProject,
  FICTIONAL_ACCOUNT,
  OTHER_FICTIONAL_ACCOUNT,
} from "../../factories";
import { expectData } from "../../helpers/action-result";
import { createAdminSession } from "../../helpers/auth";
import { callAction, callLoader, testUrl } from "../../helpers/route";

beforeEach(() => {
  invalidateCommunityInfo();
});

const project = async (slug: string) =>
  expectData(
    await callLoader(projectLoader, {
      url: testUrl(href("/projekti/:slug", { slug })),
      params: { slug },
    }),
  );
const post = async (slug: string) =>
  expectData(
    await callLoader(postLoader, {
      url: testUrl(href("/objave/:slug", { slug })),
      params: { slug },
    }),
  );

async function list(search = "") {
  const { projects } = expectData(
    await callLoader(listLoader, { url: testUrl(`/projekti${search}`) }),
  );

  return projects.map(({ name }) => name);
}

async function onlyCover() {
  const { projects } = expectData(await callLoader(listLoader, { url: testUrl("/projekti") }));

  return projects[0]?.coverSrc;
}

async function sitemap() {
  const response = await sitemapLoader();

  return response.text();
}

/** What a linked post shows about its project. */
async function projectOf(slug: string) {
  const data = await post(slug);

  return data.project;
}

const image = {
  contentType: "image/webp",
  data: new Uint8Array([1, 2, 3]),
  byteSize: 3,
  width: 1,
  height: 1,
};

describe("project visibility", () => {
  it.each(["draft", "hidden"] as const)(
    "keeps a %s project out of every public place",
    async (visibility) => {
      const secret = await createProject({
        name: "Tajni projekat",
        visibility,
        showOnHome: true,
        images: { create: { ...image, position: 0 } },
      });
      const linked = await createPost({
        projectId: secret.id,
        status: "published",
        type: "sergija",
      });

      await expect(project(secret.slug)).rejects.toMatchObject({ status: 404 });
      expect(await list()).toEqual([]);
      expect(await projectOf(linked.slug)).toBeNull();

      const home = expectData(await callLoader(homeLoader, { url: testUrl("/") }));
      const layout = expectData(await callLoader(layoutLoader, { url: testUrl("/") }));
      const addresses = await sitemap();
      const photo = await prisma.projectImage.findFirstOrThrow();

      expect(home.projects).toEqual([]);
      expect(layout.navigation.showProjects).toBe(false);
      expect(addresses).not.toContain("/projekti");
      expect(addresses).toContain(`/objave/${linked.slug}`);
      await expect(
        callLoader(photoLoader, { url: testUrl("/"), params: { id: photo.id } }),
      ).rejects.toMatchObject({ status: 404 });

      const { cookie } = await createAdminSession();
      const forEditor = await callLoader(photoLoader, {
        url: testUrl("/"),
        params: { id: photo.id },
        cookie,
      });

      expect(forEditor.headers.get("Cache-Control")).toBe("private, no-store");
    },
  );

  it("shows editors a draft as visitors would see it", async () => {
    const { context } = await createAdminSession();
    const { id } = await createProject({ visibility: "draft" });
    const preview = expectData(
      await callLoader(previewLoader, { url: testUrl("/"), params: { id }, context }),
    );

    expect(preview.project.contributions).toMatchObject([{ account: FICTIONAL_ACCOUNT }]);
  });

  it("shows a published project everywhere it belongs", async () => {
    const shown = await createProject({
      showOnHome: true,
      images: { create: { ...image, position: 0 } },
    });

    await createProject({ name: "Nije na početnoj" });

    const home = expectData(await callLoader(homeLoader, { url: testUrl("/") }));
    const layout = expectData(await callLoader(layoutLoader, { url: testUrl("/") }));
    const photo = await prisma.projectImage.findFirstOrThrow();
    const response = await callLoader(photoLoader, { url: testUrl("/"), params: { id: photo.id } });

    expect(home.projects.map(({ slug }) => slug)).toEqual([shown.slug]);
    expect(layout.navigation.showProjects).toBe(true);
    expect(await sitemap()).toContain(`/projekti/${shown.slug}`);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("filters the list without losing a project", async () => {
    await createProject({ name: "Gotov", status: "completed" });
    await createProject({ name: "Obustavljen", status: "paused" });
    await createProject({ name: "U toku", status: "active" });

    expect(await list()).toEqual(["U toku", "Obustavljen", "Gotov"]);
    expect(await list("?status=aktivni")).toEqual(["U toku", "Obustavljen"]);
    expect(await list("?status=zavrseni")).toEqual(["Gotov"]);
  });
});

describe("money", () => {
  it("shows only the latest amount and never the history or the editor", async () => {
    const { user } = await createAdminSession({ email: "urednik@example.test" });
    const { slug } = await createProject({
      fundingEntries: {
        create: [
          { raised: 777_700, asOf: new Date("2027-01-01"), goal: 2_000_000, editorId: user.id },
          { raised: 1_250_000, asOf: new Date("2027-02-01"), goal: 5_000_000, editorId: user.id },
        ],
      },
    });
    const data = await project(slug);

    expect(data.project.funding).toEqual({
      raised: 1_250_000,
      asOf: new Date("2027-02-01"),
      goal: 5_000_000,
    });
    expect(JSON.stringify(data)).not.toMatch(/777700|2000000|urednik@example\.test/);
  });

  it("removes payment details and keeps the total when collecting ends", async () => {
    const { id, slug } = await createProject({
      fundingEntries: { create: { raised: 1_250_000, asOf: new Date("2027-02-01") } },
    });

    expect(await project(slug)).toMatchObject({
      project: { contributions: [{ kind: "domestic", account: FICTIONAL_ACCOUNT }] },
    });

    for (const fundraising of ["paused", "ended"] as const) {
      await prisma.project.update({ where: { id }, data: { fundraising } });
      const data = await project(slug);

      expect(data.project.funding?.raised).toBe(1_250_000);
      expect(JSON.stringify(data)).not.toContain(FICTIONAL_ACCOUNT);
    }
  });
});

describe("linked posts", () => {
  it("shows current payment details in every linked sergija, and only there", async () => {
    const { id } = await createProject();
    const posts = await Promise.all([
      createPost({ projectId: id, status: "published", type: "sergija" }),
      createPost({ projectId: id, status: "published", type: "sergija" }),
    ]);
    const news = await createPost({ projectId: id, status: "published", type: "obavijest" });

    const accounts = async () => {
      const linked = await Promise.all(posts.map(({ slug }) => projectOf(slug)));

      return linked.map((shown) => shown?.contributions);
    };

    expect(await accounts()).toMatchObject([
      [{ account: FICTIONAL_ACCOUNT }],
      [{ account: FICTIONAL_ACCOUNT }],
    ]);
    expect(await projectOf(news.slug)).toMatchObject({ contributions: [] });

    await prisma.projectContributions.update({
      where: { projectId: id },
      data: { domesticAccount: OTHER_FICTIONAL_ACCOUNT },
    });
    expect(await accounts()).toMatchObject([
      [{ account: OTHER_FICTIONAL_ACCOUNT }],
      [{ account: OTHER_FICTIONAL_ACCOUNT }],
    ]);

    await prisma.project.update({ where: { id }, data: { fundraising: "paused" } });
    expect(await accounts()).toEqual([[], []]);
  });

  it("follows the account on the contact page when the project uses it", async () => {
    const communityBank = {
      bankAccount: OTHER_FICTIONAL_ACCOUNT,
      bankBeneficiary: "Džemat Primjer",
    };

    await createCommunityInfo(communityBank);
    const { slug } = await createProject({
      contributions: { create: { accountSource: "community", domesticEnabled: true } },
    });

    expect(await project(slug)).toMatchObject({
      project: { contributions: [{ kind: "domestic", account: OTHER_FICTIONAL_ACCOUNT }] },
    });

    await createCommunityInfo({ ...communityBank, showBank: false });
    invalidateCommunityInfo();
    expect(await project(slug)).toMatchObject({ project: { contributions: [] } });
  });

  it("builds news and the gallery from published posts, newest first", async () => {
    const { id, slug } = await createProject();
    const older = await createPost({
      projectId: id,
      title: "Prvi planovi",
      publishedAt: new Date("2026-08-20"),
      status: "published",
    });
    const newer = await createPost({
      projectId: id,
      title: "Početak radova",
      publishedAt: new Date("2027-03-01"),
      status: "published",
    });

    for (const { id: postId } of [older, newer]) {
      await prisma.postImage.create({ data: { ...image, postId } });
    }

    const titles = async () => {
      const { posts } = await project(slug);

      return [posts.news.map(({ title }) => title), posts.photos.map((photo) => photo.postTitle)];
    };

    expect(await titles()).toEqual([
      ["Početak radova", "Prvi planovi"],
      ["Početak radova", "Prvi planovi"],
    ]);

    await prisma.post.update({ where: { id: newer.id }, data: { status: "draft" } });
    expect(await titles()).toEqual([["Prvi planovi"], ["Prvi planovi"]]);
  });

  it("limits project managers to published news while allowing writers with both grants to link drafts", async () => {
    const { context, cookie } = await createAdminSession({ roleIds: ["manager"] });
    const both = await createAdminSession({ roleIds: ["manager", "editor"] });
    const writer = await createAdminSession({ roleIds: ["editor"] });
    const { id } = await createProject({
      visibility: "hidden",
      images: { create: { ...image, position: 0 } },
    });
    const draft = await createPost({ status: "draft" });
    const published = await createPost({ status: "published" });
    const photo = await prisma.postImage.create({
      data: { ...image, postId: draft.id, position: 0 },
    });
    const projectPhoto = await prisma.projectImage.findFirstOrThrow();
    const url = testUrl(`/admin/projekti/${id}/novosti?trazi=`);
    const args = { url, params: { id }, context };
    const read = async () => expectData(await callLoader(postsLoader, args));

    const change = (intent: string, postId: string, access = context) => {
      const formData = new FormData();

      formData.set("intent", intent);
      formData.set("id", postId);

      return callAction(postsAction, { ...args, context: access, formData });
    };

    const { found } = await read();

    expect(found.map((p) => p.id)).toEqual([published.id]);
    await expect(change("link", draft.id)).rejects.toMatchObject({ status: 404 });
    await change("link", draft.id, both.context);
    await change("link", published.id);
    const { linked } = await read();

    expect(linked.map((p) => p.id)).toEqual([published.id]);
    await expect(change("unlink", draft.id)).rejects.toMatchObject({ status: 404 });
    await change("unlink", published.id);
    await expect(
      callLoader(postPhotoLoader, { url, cookie, params: { id: photo.id } }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      callLoader(photoLoader, { url, cookie: writer.cookie, params: { id: projectPhoto.id } }),
    ).rejects.toMatchObject({ status: 404 });
    const allowed = await callLoader(photoLoader, { url, cookie, params: { id: projectPhoto.id } });

    expect(allowed.status).toBe(200);
  });

  it("finds an old post without Bosnian letters, and links and unlinks it without a notification", async () => {
    const { context } = await createAdminSession();
    const { id } = await createProject();
    const other = await createProject({ name: "Parking" });
    const old = await createPost({
      title: "Budući izgled naše džamije",
      status: "published",
      projectId: other.id,
    });
    const url = testUrl(`${href("/admin/projekti/:id/novosti", { id })}?trazi=buduci dzamij`);
    const { found } = expectData(await callLoader(postsLoader, { url, params: { id }, context }));

    expect(found).toMatchObject([{ id: old.id, project: { name: "Parking" } }]);

    const change = async (intent: "link" | "unlink") => {
      const formData = new FormData();

      formData.set("intent", intent);
      formData.set("id", old.id);
      await callAction(postsAction, { url, params: { id }, formData, context });

      return prisma.post.findUniqueOrThrow({ where: { id: old.id } });
    };

    expect(await change("link")).toMatchObject({ projectId: id, status: "published" });
    expect(await change("unlink")).toMatchObject({ projectId: null, status: "published" });
    expect(await prisma.pushNotification.count()).toBe(0);
  });

  it("offers the newest unlinked posts before a search, and none while the list is closed", async () => {
    const { context } = await createAdminSession();
    const { id } = await createProject();

    await createPost({ title: "Starija", publishedAt: new Date("2026-08-01") });
    await createPost({ title: "Novija", publishedAt: new Date("2026-09-01") });
    await createPost({ title: "Već povezana", projectId: id });

    const foundWith = async (search: string) => {
      const url = testUrl(`${href("/admin/projekti/:id/novosti", { id })}${search}`);
      const { found } = expectData(await callLoader(postsLoader, { url, params: { id }, context }));

      return found.map(({ title }) => title);
    };

    expect(await foundWith("?trazi=")).toEqual(["Novija", "Starija"]);
    expect(await foundWith("")).toEqual([]);
  });

  it("puts the newest published photo on a card without a cover", async () => {
    const { id } = await createProject();

    const postWithPhoto = async (publishedAt: string, status: "published" | "draft") => {
      const post = await createPost({ projectId: id, publishedAt: new Date(publishedAt), status });

      return prisma.postImage.create({ data: { ...image, postId: post.id } });
    };

    expect(await onlyCover()).toBeNull();

    await postWithPhoto("2026-08-01", "published");
    const newest = await postWithPhoto("2026-09-01", "published");

    await postWithPhoto("2026-10-01", "draft");
    await createPost({ projectId: id, publishedAt: new Date("2026-11-01"), status: "published" });
    expect(await onlyCover()).toBe(`/slike/${newest.id}`);

    const cover = await prisma.projectImage.create({
      data: { ...image, position: 0, projectId: id },
    });

    expect(await onlyCover()).toBe(`/slike/projekat/${cover.id}`);
  });

  it("marks a sergija whose text still has a typed account", async () => {
    const { context } = await createAdminSession();
    const { id } = await createProject();

    await createPost({
      title: "S računom",
      projectId: id,
      type: "sergija",
      body: "<p>Broj računa: 129-007-94010284-94</p>",
    });
    await createPost({
      title: "Bez računa",
      projectId: id,
      type: "sergija",
      body: "<p>Hvala.</p>",
    });

    const { linked } = expectData(
      await callLoader(postsLoader, { url: testUrl("/"), params: { id }, context }),
    );

    expect(
      Object.fromEntries(linked.map(({ title, hasTypedAccount }) => [title, hasTypedAccount])),
    ).toEqual({ "S računom": true, "Bez računa": false });
  });
});
