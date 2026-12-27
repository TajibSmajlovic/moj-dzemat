import { href } from "react-router";

import { expect } from "@playwright/test";

import {
  adminNewPostHref,
  adminPostHref,
  adminPostsPageHref,
  postHref,
} from "../../app/features/posts/post-routes";
import { ADMIN_POSTS_PAGE_SIZE } from "../../app/lib/pagination";
import { prisma } from "../../app/server/db.server";
import { POSTS_TITLES, SEEDED_POSTS, ensurePosts } from "./fixtures/seed-posts";
import { loginAsAdmin } from "./utils/admin";
import { openBeforeScripts } from "./utils/early-edit";
import { fillPostForm, uploadTinyPng } from "./utils/post-form";
import {
  ADMIN_POST_EDIT_URL,
  ADMIN_POST_NEW_URL,
  ADMIN_POST_PREVIEW_URL,
  ADMIN_POSTS_PAGE_TWO_URL,
  ADMIN_POSTS_URL,
  adminPostItem,
  createPostThroughAdmin,
  openDeleteDialogForPost,
} from "./utils/posts";
import { test } from "./utils/test";

const PAGINATION_PAGE_TWO_TITLES = POSTS_TITLES.slice(ADMIN_POSTS_PAGE_SIZE);
const FIRST_PAGE_NEWEST_TITLE = POSTS_TITLES[0];
const SEEDED_SLUGS = SEEDED_POSTS.map((post) => post.slug);

test.describe("posts", () => {
  // The deletion test empties the seeded second page, and specs in other
  // files assert against the full seed. Restoring here keeps the fixture
  // whole no matter which test ran, or which one failed part way through.
  test.afterEach(async () => {
    await prisma.post.updateMany({
      where: { slug: SEEDED_POSTS[0].slug },
      data: { featured: false, featuredUntil: null, pinned: false, pinnedUntil: null },
    });
    await deleteUnseededPosts();
    await ensurePosts();
  });

  test.afterAll(async () => {
    await prisma.$disconnect();
  });

  test("admin can navigate paginated post results", async ({ page }) => {
    await loginAsAdmin(page);
    await expect(
      page.getByRole("link", { name: FIRST_PAGE_NEWEST_TITLE, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: PAGINATION_PAGE_TWO_TITLES[0], exact: true }),
    ).toHaveCount(0);

    await page.getByRole("link", { name: "Sljedeća stranica" }).click();

    await expect(page).toHaveURL(ADMIN_POSTS_PAGE_TWO_URL);
    await expect(
      page.getByRole("link", { name: PAGINATION_PAGE_TWO_TITLES[0], exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: FIRST_PAGE_NEWEST_TITLE, exact: true }),
    ).toHaveCount(0);

    await page.getByRole("link", { name: "Prethodna stranica" }).click();

    await expect(page).toHaveURL(ADMIN_POSTS_URL);
    await expect(page.getByText("Stranica 1 od 2")).toBeVisible();
    await expect(
      page.getByRole("link", { name: FIRST_PAGE_NEWEST_TITLE, exact: true }),
    ).toBeVisible();
  });

  test("admin can turn featured status on and off from the post list", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAsAdmin(page);

    const post = adminPostItem(page, FIRST_PAGE_NEWEST_TITLE);
    const feature = post.getByRole("button", { name: "Istakni", exact: true });
    const unfeature = post.getByRole("button", { name: "Ukloni istaknuto" });

    await feature.click();
    const dialog = page.getByRole("alertdialog", { name: "Istakni objavu" });

    await expect(dialog.getByLabel("Koliko dugo")).toBeFocused();
    await dialog.getByLabel("Koliko dugo").selectOption("Do određenog datuma");
    await dialog.getByLabel("Posljednji dan").fill("");
    await dialog.getByRole("button", { name: "Istakni" }).click();
    await expect(dialog.getByText("Odaberite posljednji dan.")).toBeVisible();
    await dialog.getByLabel("Posljednji dan").fill("2030-09-13");
    await expect(dialog.getByText("petak, 13. septembar 2030.")).toBeVisible();
    await dialog.getByRole("button", { name: "Istakni" }).click();

    await expect(page.getByText("Objava je istaknuta do 13.09.2030.")).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(unfeature).toHaveAttribute("aria-pressed", "true");
    await expect(unfeature).toBeFocused();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(post.getByText("Istaknuto do 13.09.2030")).toBeVisible();
    await unfeature.click();
    await expect(page.getByText("Uklonjeno iz istaknutih.")).toBeVisible();
    await page.reload();
    await expect(feature).toHaveAttribute("aria-pressed", "false");
  });

  test("the post form shows, keeps, extends and removes a last day", async ({ page }) => {
    const slug = SEEDED_POSTS[0].slug;
    const { id } = await prisma.post.findUniqueOrThrow({ where: { slug }, select: { id: true } });
    const stored = () =>
      prisma.post.findUniqueOrThrow({
        where: { slug },
        select: { featured: true, featuredUntil: true, pinned: true, pinnedUntil: true },
      });
    const off = { featured: false, featuredUntil: null, pinned: false, pinnedUntil: null };
    const lastDay = new Date("2030-09-13T00:00:00Z");
    const featured = page.getByRole("checkbox", { name: "Istaknuto" });
    const pinned = page.getByRole("checkbox", { name: "Na vrhu" });
    const featuredFor = page.getByLabel("Koliko dugo je istaknuto");
    const pinnedFor = page.getByLabel("Koliko dugo je na vrhu");

    const save = async () => {
      await page.getByRole("button", { name: "Sačuvaj izmjene" }).click();
      await expect(page).toHaveURL(postHref(slug));
    };

    await loginAsAdmin(page);
    await page.goto(adminPostHref(id));
    await featured.check();
    await expect(featuredFor).toHaveValue("30");
    await expect(page.getByText(/^Posljednji dan: .+ 20\d\d\.$/)).toBeVisible();
    await featuredFor.selectOption("Do određenog datuma");
    await page.getByLabel("Posljednji dan").fill("2030-09-13");
    await pinned.check();
    await expect(page.getByText("petak, 13. septembar 2030.")).toHaveCount(2);
    await pinnedFor.selectOption("Bez vremenskog ograničenja");
    await save();
    expect(await stored()).toEqual({
      featured: true,
      featuredUntil: lastDay,
      pinned: true,
      pinnedUntil: null,
    });

    await page.goto(adminPostHref(id));
    await expect(featuredFor).toHaveValue("date");
    await expect(pinnedFor).toHaveValue("none");
    await page.getByLabel("Posljednji dan").fill("2031-01-31");
    await pinned.uncheck();
    await save();
    expect(await stored()).toEqual({
      ...off,
      featured: true,
      featuredUntil: new Date("2031-01-31T00:00:00Z"),
    });

    await page.goto(adminPostHref(id));
    await featured.uncheck();
    await save();
    expect(await stored()).toEqual(off);
  });

  test("a last day changed before the page has loaded is saved", async ({ page }) => {
    const where = { slug: SEEDED_POSTS[0].slug };
    const { id } = await prisma.post.update({
      where,
      data: {
        featured: true,
        featuredUntil: new Date("2030-09-13T00:00:00Z"),
        pinned: true,
        pinnedUntil: new Date("2030-09-13T00:00:00Z"),
      },
    });

    await loginAsAdmin(page);
    const loadScripts = await openBeforeScripts(page, adminPostHref(id));

    await page.locator("#post-featured-until").fill("2031-01-31");
    await page.getByLabel("Koliko dugo je na vrhu").selectOption("Bez vremenskog ograničenja");
    await loadScripts();

    // Any later edit makes React write its own values back into the fields.
    await page.getByRole("checkbox", { name: "Objavi odmah" }).uncheck();
    await page.getByRole("checkbox", { name: "Objavi odmah" }).check();
    await expect(page.getByText("petak, 31. januar 2031.")).toBeVisible();
    await page.getByRole("button", { name: "Sačuvaj izmjene" }).click();
    await expect(page).toHaveURL(postHref(where.slug));

    expect(await prisma.post.findUniqueOrThrow({ where })).toMatchObject({
      featured: true,
      featuredUntil: new Date("2031-01-31T00:00:00Z"),
      pinned: true,
      pinnedUntil: null,
    });
  });

  test("post fields changed before the page has loaded are saved", async ({ page }) => {
    const { id } = await prisma.post.create({
      data: {
        title: "Stari naslov",
        slug: "stari-naslov",
        body: "<p>Tekst objave.</p>",
        type: "obavijest",
        status: "published",
        publishedAt: new Date("2000-01-01T00:00:00Z"),
      },
    });

    await loginAsAdmin(page);
    const loadScripts = await openBeforeScripts(page, adminPostHref(id));

    await page.getByRole("textbox", { name: "Naslov" }).fill("Novi naslov");
    await page.getByLabel("Dio URL-a").fill("nova-adresa");
    await page.getByLabel("Vrsta").selectOption("hutba");
    await page.getByLabel("YouTube link 1").fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    await loadScripts();

    // Any later edit makes React write its own values back into the fields.
    await page.getByRole("button", { name: "Dodaj video" }).click();
    await page.getByRole("button", { name: "Sačuvaj izmjene" }).click();
    await expect(page).toHaveURL(postHref("nova-adresa"));
    await expect(page.getByRole("button", { name: "Reprodukuj video: Novi naslov" })).toBeVisible();

    const markup = await page.locator('script[type="application/ld+json"]').allTextContents();

    expect(markup.join("")).toContain('"Article"');
    expect(markup.join("")).not.toContain('"VideoObject"');

    expect(
      await prisma.post.findUniqueOrThrow({ where: { id }, include: { videos: true } }),
    ).toMatchObject({
      title: "Novi naslov",
      slug: "nova-adresa",
      type: "hutba",
      videos: [{ providerId: "dQw4w9WgXcQ" }],
    });
  });

  test("a title typed before the page has loaded still sets the address", async ({ page }) => {
    await loginAsAdmin(page);
    const loadScripts = await openBeforeScripts(page, adminNewPostHref({ type: "obavijest" }));

    await page.getByRole("textbox", { name: "Naslov" }).fill("Radovi na džamiji");
    await loadScripts();
    await expect(page.getByLabel("Dio URL-a")).toHaveValue("radovi-na-dzamiji");

    await page.getByRole("button", { name: "Dodaj video" }).click();
    await expect(page.getByRole("textbox", { name: "Naslov" })).toHaveValue("Radovi na džamiji");
  });

  test("a post that moves to another page still confirms the change", async ({ page }) => {
    const older = SEEDED_POSTS.slice(ADMIN_POSTS_PAGE_SIZE, ADMIN_POSTS_PAGE_SIZE + 4);
    const where = { slug: { in: older.map(({ slug }) => slug) } };

    await prisma.post.updateMany({ where, data: { pinned: true } });

    try {
      await loginAsAdmin(page);

      // The message was lost only some of the time, so one move would not prove much.
      for (const { title } of older) {
        await page.goto(adminPostsPageHref(1));
        const post = adminPostItem(page, title);

        await post.getByRole("button", { name: "Ukloni sa vrha" }).click();
        await expect(post).toHaveCount(0);
        await expect(page.getByText("Objava više nije na vrhu.")).toBeVisible();
      }
    } finally {
      await prisma.post.updateMany({ where, data: { pinned: false } });
    }
  });

  test("deleting the last post on a page returns to the page before it", async ({ page }) => {
    const [cancelled, last] = PAGINATION_PAGE_TWO_TITLES;

    if (!cancelled || !last) throw new Error("Expected at least two seeded posts on page 2.");

    await prisma.post.deleteMany({
      where: { slug: { in: SEEDED_SLUGS.slice(ADMIN_POSTS_PAGE_SIZE + 2) } },
    });
    await loginAsAdmin(page);
    await page.goto(adminPostsPageHref(2));

    const dialog = page.getByRole("alertdialog", { name: "Obrisati objavu?" });

    await openDeleteDialogForPost(page, cancelled);
    await expect(dialog.getByText(cancelled)).toBeVisible();
    await dialog.getByRole("button", { name: "Odustani" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("link", { name: cancelled, exact: true })).toBeVisible();

    await openDeleteDialogForPost(page, cancelled);
    await dialog.getByRole("button", { name: "Obriši objavu" }).click();
    await expect(page.getByText(`Objava "${cancelled}" obrisana.`)).toBeVisible();
    await expect(page.getByRole("link", { name: cancelled, exact: true })).toHaveCount(0);
    await expect(page.getByText("Stranica 2 od 2")).toBeVisible();

    await openDeleteDialogForPost(page, last);
    await dialog.getByRole("button", { name: "Obriši objavu" }).click();
    await expect(page.getByText(`Objava "${last}" obrisana.`)).toBeVisible();
    await expect(page).toHaveURL(ADMIN_POSTS_URL);
    await expect(
      page.getByRole("link", { name: FIRST_PAGE_NEWEST_TITLE, exact: true }),
    ).toBeVisible();
  });

  test("new posts start checked and changing type preserves a deliberate opt-out", async ({
    page,
  }) => {
    await loginAsAdmin(page);
    const checkbox = page.getByRole("checkbox", { name: "Pošalji obavijest" });
    const types = ["hutba", "smrtovnica", "sergija", "price", "obavijest"] as const;

    for (const type of types) {
      await page.goto(adminNewPostHref({ type }));
      await expect(checkbox).toBeChecked();
    }

    await checkbox.uncheck();

    for (const type of types) {
      await page.getByLabel("Vrsta").selectOption(type);
      await expect(checkbox).not.toBeChecked();
    }

    await page.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(page.getByText("Naslov je obavezan.")).toBeVisible();
    await expect(checkbox).not.toBeChecked();
  });

  test("admin can upload and remove a post image through admin flow", async ({ page }) => {
    const unique = Date.now();
    const title = `E2E objava sa slikom ${unique}`;
    const slug = `e2e-objava-slika-${unique}`;

    await loginAsAdmin(page);
    await page.goto(adminNewPostHref({ type: "obavijest" }));
    await expect(page).toHaveURL(ADMIN_POST_NEW_URL);

    await fillPostForm(page, {
      title,
      slug,
      body: "E2E sadržaj sa uploadovanom slikom.",
      publish: true,
    });

    await uploadTinyPng(page);

    await page.getByRole("button", { name: "Objavi", exact: true }).click();

    await expect(page).toHaveURL(new RegExp(`${postHref(slug)}$`));
    await expect(page.locator('img[src^="/slike/"]')).toHaveCount(1);
    await expect(page.locator('img[src^="/slike/"]')).toHaveAttribute("alt", title);
    await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute("content", title);
    await page.getByRole("button", { name: "Otvori sliku 1 preko cijelog ekrana" }).click();
    const lightbox = page.getByRole("dialog", { name: "Pregled slike preko cijelog ekrana" });

    await expect(lightbox).toBeVisible();
    await expect(lightbox.locator('img[src^="/slike/"]')).toBeVisible();
    await expect(lightbox.locator('img[src^="/slike/"]')).toHaveAttribute("alt", title);
    await lightbox.getByRole("button", { name: "Zatvori prikaz slike" }).click();
    await expect(lightbox).toBeHidden();
    await page.getByRole("link", { name: "Uredi" }).click();
    await expect(page).toHaveURL(ADMIN_POST_EDIT_URL);
    await expect(page.locator('img[src^="/slike/"]')).toHaveCount(1);

    await page.getByRole("button", { name: "Obriši" }).click();
    const dialog = page.getByRole("alertdialog");

    await expect(dialog.getByRole("heading", { name: "Obrisati sliku?" })).toBeVisible();

    await dialog.getByRole("button", { name: "Obriši sliku" }).click();

    await expect(page.getByText("Slika obrisana.")).toBeVisible();
    await expect(page.locator('img[src^="/slike/"]')).toHaveCount(0);
    await page.getByRole("link", { name: "Odustani" }).click();
    await expect(page).toHaveURL(/\/admin\/objave$/);
  });

  test("admin can draft, preview, and publish post", async ({ page }) => {
    const unique = Date.now();
    const title = `E2E nacrt ${unique}`;
    const slug = `e2e-nacrt-${unique}`;

    await loginAsAdmin(page);
    await page.goto(adminNewPostHref({ type: "obavijest" }));
    await expect(page).toHaveURL(ADMIN_POST_NEW_URL);

    await fillPostForm(page, {
      title,
      slug,
      body: "Ovaj tekst je prvo skriven od javnosti.",
    });

    await page.getByRole("button", { name: "Sačuvaj" }).click();

    await expect(page).toHaveURL(ADMIN_POST_PREVIEW_URL);
    await expect(page.getByText("Objava je uspješno dodana.")).toBeVisible();
    await expect(page.getByRole("main").getByText("Neobjavljeno")).toBeVisible();
    await expect(page.getByRole("heading", { name: title }).first()).toBeVisible();

    await page.goto(href("/"));
    await expect(page.getByRole("heading", { level: 3, name: title })).toHaveCount(0);

    const draftDetail = await page.goto(postHref(slug));

    expect(draftDetail?.status()).toBe(404);

    await page.goto(href("/admin/objave"));
    await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible();

    await expect(adminPostItem(page, title).getByText("Neobjavljeno")).toBeVisible();

    await page.getByRole("link", { name: title, exact: true }).click();
    await expect(page).toHaveURL(ADMIN_POST_EDIT_URL);
    await page.getByRole("link", { name: "Pregled" }).click();
    await expect(page).toHaveURL(ADMIN_POST_PREVIEW_URL);

    await page.getByRole("button", { name: "Objavi", exact: true }).click();
    const question = page.getByRole("alertdialog", { name: "Objaviti i poslati obavijest?" });

    await question.getByRole("button", { name: "Odustani" }).click();
    await expect(page.getByRole("main").getByText("Neobjavljeno")).toBeVisible();
    await page.getByRole("button", { name: "Objavi", exact: true }).click();
    await question.getByRole("button", { name: "Objavi" }).click();
    await expect(page.getByText("Objava je objavljena.")).toBeVisible();
    await expect(page.getByRole("main").getByText("Objavljeno")).toBeVisible();

    const publishedDetail = await page.goto(postHref(slug));

    expect(publishedDetail?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.getByText("Ovaj tekst je prvo skriven od javnosti.")).toBeVisible();
  });

  test("logged-in admin can edit a post from the public detail page", async ({ page }) => {
    const unique = Date.now();
    const title = `E2E objava ${unique}`;
    const slug = `e2e-objava-${unique}`;
    const updatedTitle = `Ažurirana E2E objava ${unique}`;
    const updatedSlug = `azurirana-e2e-objava-${unique}`;

    await loginAsAdmin(page);
    await createPostThroughAdmin(page, { title, slug });

    await expect(page.getByText("Objava je uspješno dodana.")).toBeVisible();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await page.getByRole("link", { name: "Uredi" }).click();

    await expect(page).toHaveURL(ADMIN_POST_EDIT_URL);

    await fillPostForm(page, {
      title: updatedTitle,
      slug: updatedSlug,
      body: "Ažurirani E2E sadržaj objave.",
    });

    await page.getByRole("button", { name: "Sačuvaj izmjene" }).click();

    await expect(page).toHaveURL(new RegExp(`${postHref(updatedSlug)}$`));
    await expect(page.getByRole("heading", { name: updatedTitle })).toBeVisible();
    await expect(page.getByText("Ažurirani E2E sadržaj objave.")).toBeVisible();
    await expect(page.getByText("Objava je uspješno ažurirana.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Uredi" })).toBeVisible();

    // Renaming the slug must NOT leave the old URL discoverable, otherwise
    // we'd serve duplicate content + leak draft slugs to crawlers.
    const oldSlugResponse = await page.goto(postHref(slug));

    expect(oldSlugResponse?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sadržaj nije pronađen");
  });
});

/**
 * Drop posts this spec created. They are dated "now", so they sort ahead of
 * the seed and would hide it from later specs. `ensurePosts` only owns seeded
 * slugs: it restores missing rows and never removes extras.
 */
async function deleteUnseededPosts() {
  await prisma.post.deleteMany({
    where: { slug: { notIn: SEEDED_SLUGS } },
  });
}
