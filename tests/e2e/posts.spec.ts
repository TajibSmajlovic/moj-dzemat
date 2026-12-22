import { href } from "react-router";

import { expect, test } from "@playwright/test";

import {
  adminNewPostHref,
  adminPostHref,
  adminPostsPageHref,
  postHref,
  postsArchiveHref,
} from "../../app/features/posts/post-routes";
import { ADMIN_POSTS_PAGE_SIZE } from "../../app/lib/pagination";
import { prisma } from "../../app/server/db.server";
import { POSTS_TITLES, SEEDED_POSTS, ensurePosts } from "./fixtures/seed-posts";
import { loginAsAdmin } from "./utils/admin";
import { fillPostForm, uploadTinyPng } from "./utils/post-form";
import {
  ADMIN_POST_EDIT_URL,
  ADMIN_POST_NEW_URL,
  ADMIN_POST_PREVIEW_URL,
  ADMIN_POSTS_INDEX_PAGE_TWO_URL,
  ADMIN_POSTS_PAGE_TWO_URL,
  ADMIN_POSTS_URL,
  adminPostItem,
  createPostThroughAdmin,
  openDeleteDialogForPost,
} from "./utils/posts";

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
      await page.getByRole("button", { name: "Spremi izmjene" }).click();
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
    let releaseScripts!: () => void;
    const scriptsReady = new Promise<void>((resolve) => {
      releaseScripts = resolve;
    });

    await loginAsAdmin(page);
    await page.route("**/*.js", async (route) => {
      await scriptsReady;
      await route.continue();
    });
    await page.goto(adminPostHref(id), { waitUntil: "commit" });
    await page.locator("#post-featured-until").fill("2031-01-31");
    await page.getByLabel("Koliko dugo je na vrhu").selectOption("Bez vremenskog ograničenja");
    releaseScripts();

    // Any later edit makes React write its own values back into the fields.
    await expect(page.getByRole("textbox", { name: "Tekst", exact: true })).toBeVisible();
    await page.getByRole("checkbox", { name: "Objavi odmah" }).uncheck();
    await page.getByRole("checkbox", { name: "Objavi odmah" }).check();
    await expect(page.getByText("petak, 31. januar 2031.")).toBeVisible();
    await page.getByRole("button", { name: "Spremi izmjene" }).click();
    await expect(page).toHaveURL(postHref(where.slug));

    expect(await prisma.post.findUniqueOrThrow({ where })).toMatchObject({
      featured: true,
      featuredUntil: new Date("2031-01-31T00:00:00Z"),
      pinned: true,
      pinnedUntil: null,
    });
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

  test("admin confirms deletion through the custom dialog", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(adminPostsPageHref(2));

    await expect(page).toHaveURL(ADMIN_POSTS_PAGE_TWO_URL);
    await expect(page.getByText("Stranica 2 od 2")).toBeVisible();

    const firstTitle = PAGINATION_PAGE_TWO_TITLES[0];

    if (!firstTitle) {
      throw new Error("Expected seeded page 2 posts to exist, but none were found.");
    }

    const firstPostLink = page.getByRole("link", { name: firstTitle, exact: true });

    await expect(firstPostLink).toBeVisible();

    await openDeleteDialogForPost(page, firstTitle);

    const dialog = page.getByRole("alertdialog");

    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Obrisati objavu?" })).toBeVisible();
    await expect(dialog.getByText(firstTitle)).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Odustani" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Obriši objavu" })).toBeVisible();

    await dialog.getByRole("button", { name: "Odustani" }).click();
    await expect(dialog).not.toBeVisible();
    await expect(firstPostLink).toBeVisible();

    for (const [index, title] of PAGINATION_PAGE_TWO_TITLES.entries()) {
      await openDeleteDialogForPost(page, title);
      await expect(dialog.getByText(title)).toBeVisible();
      await dialog.getByRole("button", { name: "Obriši objavu" }).click();

      await expect(page.getByText(`Objava "${title}" obrisana.`)).toBeVisible();
      await expect(page.getByRole("link", { name: title, exact: true })).toHaveCount(0);

      if (index < PAGINATION_PAGE_TWO_TITLES.length - 1) {
        // Delete is submitted from an index-route <Form>. React Router appends
        // ?index to disambiguate index action vs parent action at the same path.
        await expect(page).toHaveURL(ADMIN_POSTS_INDEX_PAGE_TWO_URL);
        await expect(page.getByText("Stranica 2 od 2")).toBeVisible();
      } else {
        // After the last item on the page is deleted, we should be redirected to the previous page since the current page would be out of range.
        await expect(page).toHaveURL(ADMIN_POSTS_URL);
        await expect(page.getByText("Stranica 2 od 2")).toHaveCount(0);
      }
    }
  });

  test("admin can publish a typed post and public visitors can find it through filters", async ({
    page,
  }) => {
    const unique = Date.now();
    const title = `E2E hutba ${unique}`;
    const slug = `e2e-hutba-${unique}`;

    await loginAsAdmin(page);
    await createPostThroughAdmin(page, {
      title,
      slug,
      type: "hutba",
      body: "Ova hutba treba biti javno dostupna samo kroz odgovarajući filter.",
    });

    await expect(page.getByText("Objava je uspješno dodana.")).toBeVisible();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();

    await page.context().clearCookies();

    await page.goto(postsArchiveHref({ activeType: "hutba" }));
    await expect(page.getByRole("heading", { name: "Sve hutbe" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 3, name: title })).toBeVisible();

    await page.goto(postsArchiveHref({ activeType: "sergija" }));
    await expect(page.getByRole("heading", { name: "Sve sergije" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 3, name: title })).toHaveCount(0);
  });

  test("admin can upload and remove a post image through admin flow", async ({ page }) => {
    const unique = Date.now();
    const title = `E2E objava sa slikom ${unique}`;
    const slug = `e2e-objava-slika-${unique}`;

    await loginAsAdmin(page);
    await page.goto(adminNewPostHref("obavijest"));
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
    await page.getByRole("button", { name: "Otvori sliku 1 preko cijelog ekrana" }).click();
    const lightbox = page.getByRole("dialog", { name: "Pregled slike preko cijelog ekrana" });

    await expect(lightbox).toBeVisible();
    await expect(lightbox.locator('img[src^="/slike/"]')).toBeVisible();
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
    await page.goto(adminNewPostHref("obavijest"));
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

    await page.getByRole("button", { name: "Spremi izmjene" }).click();

    await expect(page).toHaveURL(new RegExp(`${postHref(updatedSlug)}$`));
    await expect(page.getByRole("heading", { name: updatedTitle })).toBeVisible();
    await expect(page.getByText("Ažurirani E2E sadržaj objave.")).toBeVisible();
    await expect(page.getByText("Objava je uspješno ažurirana.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Uredi" })).toBeVisible();

    // Renaming the slug must NOT leave the old URL discoverable, otherwise
    // we'd serve duplicate content + leak draft slugs to crawlers.
    const oldSlugResponse = await page.goto(postHref(slug));

    expect(oldSlugResponse?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: /Sadržaj nije pronađen/ })).toBeVisible();
  });

  test("creating a post with an already-taken slug shows an inline server-side error", async ({
    page,
  }) => {
    const slug = SEEDED_POSTS[0].slug;

    await loginAsAdmin(page);
    await page.goto(adminNewPostHref("obavijest"));
    await fillPostForm(page, {
      title: "Drugi pokušaj",
      slug,
      body: "Pokušaj ponovne upotrebe sluga.",
    });

    await page.getByRole("button", { name: "Sačuvaj" }).click();

    await expect(page).toHaveURL(ADMIN_POST_NEW_URL);
    await expect(page.getByText("Slug je već zauzet. Odaberite drugi.")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Naslov" })).toHaveValue("Drugi pokušaj");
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
