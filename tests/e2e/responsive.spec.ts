import { href } from "react-router";

import { expect, type Locator } from "@playwright/test";

import { prisma } from "../../app/server/db.server";
import { ensurePosts, POSTS_TITLES, SEEDED_POSTS } from "./fixtures/seed-posts";
import { loginAsAdmin } from "./utils/admin";
import { expectNoHorizontalOverflow } from "./utils/layout";
import { test } from "./utils/test";

test.use({ viewport: { width: 820, height: 1180 } });

test("the active announcement stays visible while reading", async ({ page }) => {
  await page.goto("/");
  const announcement = page.getByRole("region", { name: "Obavijest zajednice" });

  await expect(announcement).toBeInViewport({ ratio: 1 });
  await page.mouse.wheel(0, 650);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(250);
  await expect(announcement).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("banner")).toBeInViewport({ ratio: 1 });
});

test("question sheet keeps keyboard focus and returns it to the reader", async ({ page }) => {
  await page.goto("/vodic");
  const ask = page.getByRole("button", { name: "Postavi pitanje", exact: true });

  await ask.press("Enter");
  const dialog = page.getByRole("dialog");

  await expect(dialog).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(dialog.locator(":focus")).toHaveCount(1);
  await expect(page.locator('nav[aria-label="Mobilna navigacija"]')).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(ask).toBeFocused();
  await expect(page.getByRole("navigation", { name: "Mobilna navigacija" })).toBeVisible();
});

test("the question form fills a phone and keeps its button above the keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/vodic#postavi-pitanje");
  const dialog = page.getByRole("dialog");
  const field = dialog.getByLabel("Vaše pitanje");
  const send = dialog.getByRole("button", { name: "Pošalji pitanje" });
  const question = "Kada počinje mekteb i šta trebamo donijeti? ".repeat(20).trim();

  await expect.poll(() => field.evaluate((element) => element.clientHeight)).toBeGreaterThan(500);
  // Safari on iPhone zooms the page in when the text of a field is smaller.
  await expect(field).toHaveCSS("font-size", "16px");
  await field.fill(question);

  // The browser under test has no on-screen keyboard, so report the space one leaves.
  await page.evaluate(() => {
    const viewport = window.visualViewport;

    Object.defineProperty(viewport, "height", { value: 450 });
    viewport?.dispatchEvent(new Event("resize"));
  });
  await expect
    .poll(() => send.evaluate((element) => element.getBoundingClientRect().bottom))
    .toBeLessThanOrEqual(450);
  await expect(field).toBeInViewport({ ratio: 1 });
  await expect(field).toHaveValue(question);
});

test("the floating question action leaves a keyboard-focused question accessible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 400 });
  await page.goto("/vodic");
  const summaries = page.getByRole("region", { name: "Odgovorena pitanja" }).locator("summary");
  const next = summaries.nth(1);

  await summaries.first().focus();
  await next.evaluate((element) => {
    const box = element.getBoundingClientRect();

    window.scrollBy(0, box.top + box.height / 2 - window.innerHeight + 108);
  });
  await page.keyboard.press("Tab");
  await expect(next).toBeFocused();
  await expect
    .poll(() =>
      next.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);

        return element.contains(hit);
      }),
    )
    .toBe(true);
});

test(
  "mobile home keeps community information within reach and links to older posts",
  { tag: "@dzemat-config" },
  async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const cards = page.getByRole("region", { name: "Lista objava" }).locator("article");

    await expect(cards).toHaveCount(6);
    const firstCard = await cards.first().boundingBox();

    expect(firstCard?.height).toBeLessThan(300);

    const feed = await page
      .getByRole("heading", { name: "Najnovije objave", exact: true })
      .boundingBox();
    const dates = await page
      .getByRole("heading", { name: "Događaji i važni datumi", exact: true })
      .boundingBox();
    const questions = await page
      .getByRole("heading", { name: "Pitanja i odgovori", exact: true })
      .boundingBox();

    expect(feed?.y).toBeLessThan(dates!.y);
    expect(dates?.y).toBeLessThan(questions!.y);
    expect(questions?.y).toBeLessThan(3 * 844);
    await expectNoHorizontalOverflow(page);

    await page.getByRole("link", { name: "Pogledaj sve objave" }).click();
    await expect(page).toHaveURL("/objave");
    await expect(page.getByRole("heading", { name: POSTS_TITLES[6], exact: true })).toBeVisible();
  },
);

test("the obituary filter and the reader's place survive a round trip", async ({ page }) => {
  await ensurePosts();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/objave?vrsta=smrtovnica");
  const filter = page.getByRole("link", { name: "Smrtovnice", exact: true });

  await expect(filter).toBeInViewport({ ratio: 1 });
  const card = page.getByRole("heading", { level: 3 }).first().getByRole("link");

  await card.click();
  await page.getByRole("button", { name: "Nazad na listu" }).click();
  await expect(page).toHaveURL(/\/objave\?vrsta=smrtovnica$/);
  await expect(filter).toHaveAttribute("aria-current", "page");
  await expect(card).toBeFocused();
  await expect(card).toBeInViewport();
  await page.goForward();
  await expect(page.getByRole("button", { name: "Nazad na listu" })).toBeVisible();
  await page.goBack();
  await expect(card).toBeFocused();
});

test.describe("featured and pinned posts", () => {
  const posts = SEEDED_POSTS.slice(0, 2);
  const where = { slug: { in: posts.map(({ slug }) => slug) } };

  test.beforeEach(async () => {
    await ensurePosts();
    await prisma.post.updateMany({ where, data: { featured: true, pinned: true } });
  });
  test.afterEach(async () => {
    await prisma.post.updateMany({
      where,
      data: { featured: false, featuredUntil: null, pinned: false, pinnedUntil: null },
    });
  });
  test("tablet readers can reach both slideshow arrows", async ({ page }) => {
    await page.goto("/");
    const next = page.getByRole("button", { name: "Sljedeći slajd" });

    await expect(next).toBeEnabled();
    await expect(next).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Prethodni slajd" })).toBeInViewport({
      ratio: 1,
    });
    await next.click();
    await expect(page.getByRole("button", { name: "Pokreni automatsku izmjenu" })).toBeVisible();
    await expect(page.getByText("2 / 2")).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(next).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Pokreni automatsku izmjenu" })).toBeVisible();
  });
  test("manual keyboard navigation stops rotation and the controls fit enlarged text", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto("/");
    const pause = page.getByRole("button", { name: "Pauziraj automatsku izmjenu" });
    const play = page.getByRole("button", { name: "Pokreni automatsku izmjenu" });

    await pause.focus();
    await play.press("Space");
    await pause.press("ArrowRight");
    await expect(page.getByText("2 / 2")).toBeVisible();
    await expect(play).toBeVisible();

    for (const size of ["150%", "200%"]) {
      await page.locator("html").evaluate((element, value) => {
        element.style.fontSize = value;
      }, size);
      await expect(page.getByRole("button", { name: "Sljedeći slajd" })).toBeInViewport({
        ratio: 1,
      });
      await expectNoHorizontalOverflow(page);
    }
  });

  test("tablet editors can identify the post even with both flags", async ({ page }) => {
    await loginAsAdmin(page);

    for (const width of [864, 900, 912]) {
      await page.setViewportSize({ width, height: 1024 });
      const post = page.getByRole("link", { name: POSTS_TITLES[0], exact: true });

      await expect(post).toBeVisible();
      const box = await post.boundingBox();

      expect(box?.width).toBeGreaterThan(120);
    }
  });

  test("tablet cards side by side keep their actions level", async ({ page }) => {
    const lastDay = new Date("2099-12-31T00:00:00Z");
    const [flagged, plain] = SEEDED_POSTS;

    await prisma.post.update({
      where: { slug: flagged.slug },
      data: { featuredUntil: lastDay, pinnedUntil: lastDay },
    });
    await prisma.post.update({
      where: { slug: plain.slug },
      data: { featured: false, pinned: false },
    });
    await page.setViewportSize({ width: 912, height: 1024 });
    await loginAsAdmin(page);

    const top = async (title: string, find: (card: Locator) => Locator) => {
      const box = await find(page.getByRole("article").filter({ hasText: title })).boundingBox();

      return Math.round(box?.y ?? NaN);
    };

    // The flagged card has one more line above its date.
    expect(await top(flagged.title, cardDate)).toBeGreaterThan(await top(plain.title, cardDate));
    expect(await top(flagged.title, deleteButton)).toBe(await top(plain.title, deleteButton));
  });
});

test(
  "public links stay accessible from a narrow phone to landscape tablet and desktop",
  { tag: "@dzemat-config" },
  async ({ page }) => {
    await page.goto("/");

    for (const [width, height] of [
      [320, 640],
      [390, 844],
      [768, 1024],
      [820, 1180],
      [1024, 768],
      [1180, 820],
      [1440, 900],
      [1920, 1080],
    ] as const) {
      await page.setViewportSize({ width, height });
      const navigation = page.getByRole("navigation", {
        name: width < 1024 ? "Mobilna navigacija" : "Glavna navigacija",
      });

      await expect(navigation.getByRole("link")).toHaveCount(4);

      for (const link of await navigation.getByRole("link").all()) {
        await expect(link).toBeInViewport({ ratio: 1 });
      }

      await expect(page.getByRole("link", { name: "Prijava za administratore" })).toBeInViewport({
        ratio: 1,
      });
    }
  },
);

test("phone pages leave room for the system buttons and the notch", async ({ page }) => {
  const phone = await page.context().newCDPSession(page);

  await phone.send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: 48 } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/vodic");
  const navigation = page.getByRole("navigation", { name: "Mobilna navigacija" });

  await expect(navigation).toBeVisible();
  expect(bottomOf(await navigation.boundingBox())).toBe(790);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect
    .poll(async () => bottomOf(await page.getByRole("contentinfo").boundingBox()))
    .toBeLessThan(790 - 58);

  await phone.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { left: 62, right: 62, bottom: 21 },
  });
  await page.setViewportSize({ width: 874, height: 402 });
  await page.getByRole("button", { name: "Postavi pitanje", exact: true }).click();
  const dialog = page.getByRole("dialog");

  await expect
    .poll(async () =>
      bottomOf(await dialog.getByRole("button", { name: "Pošalji pitanje" }).boundingBox()),
    )
    .toBeLessThanOrEqual(402 - 21);

  for (const control of [
    page.getByRole("heading", { level: 1, includeHidden: true }),
    dialog.getByRole("button", { name: "Zatvori" }),
    dialog.getByLabel("Vaše pitanje"),
  ]) {
    const box = await control.boundingBox();

    expect(box?.x).toBeGreaterThanOrEqual(62);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(812);
  }
});

test("an editor reaches every action above the system buttons", async ({ page }) => {
  const systemButtonsTop = 844 - 48;
  const phone = await page.context().newCDPSession(page);

  await phone.send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: 48 } });
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAsAdmin(page);
  await page.getByRole("button", { name: /^Admin meni/ }).click();
  const publicSite = page.getByRole("dialog").getByRole("link", { name: "Javna stranica" });

  await expect(publicSite).toBeVisible();
  expect(bottomOf(await publicSite.boundingBox())).toBeLessThanOrEqual(systemButtonsTop);

  const { id } = await prisma.post.findFirstOrThrow({ select: { id: true } });

  await page.goto(href("/admin/objave/:id", { id }));
  const save = page.getByRole("button", { name: /izmjene$/ });

  await expect(save).toBeVisible();
  expect(bottomOf(await save.boundingBox())).toBeLessThanOrEqual(systemButtonsTop);
  await save.click();
  const toast = page.locator("[data-sonner-toast]");

  await expect(toast).toBeVisible();
  await expect
    .poll(async () => bottomOf(await toast.boundingBox()))
    .toBeLessThanOrEqual(systemButtonsTop);

  await page.goto("/admin/namazi");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  // The page is longer than the screen, so its end only gets this high by leaving room.
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect
    .poll(async () => bottomOf(await page.getByRole("main").boundingBox()))
    .toBeLessThanOrEqual(systemButtonsTop);
});

test("the installed app opens with the logo once and then shows the page", async ({ page }) => {
  await page.addInitScript(() => {
    const matchMedia = globalThis.matchMedia.bind(globalThis);

    // The browser under test cannot install the app, so report that it runs installed.
    Object.defineProperty(globalThis, "matchMedia", {
      value: (query: string) => matchMedia(query === "(display-mode: standalone)" ? "all" : query),
    });
  });
  const logo = page.locator(".launch-screen");

  await page.goto("/", { waitUntil: "commit" });
  await expect(logo).toBeVisible();
  await expect(logo).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Mobilna navigacija" })).toBeVisible();

  await page.reload({ waitUntil: "commit" });
  await expect(page.getByRole("navigation", { name: "Mobilna navigacija" })).toBeVisible();
  // The logo leaves by itself within seconds, so waiting for it to hide would prove nothing.
  await expect(page.locator("html")).not.toHaveAttribute("data-launching");
});

test("an editor can reach an obituary from the lock and upload before typing", async ({ page }) => {
  await loginAsAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("link", { name: "Otvori admin panel" }).click();
  await page.getByRole("link", { name: "Nova objava", exact: true }).first().click();
  await page.getByRole("link", { name: /^Smrtovnica/ }).click();
  // The type picker shows the same words, so wait for the form before measuring.
  await expect(page.getByRole("heading", { name: "Nova smrtovnica" })).toBeVisible();
  const photo = page.getByText("Dodajte fotografiju smrtovnice");
  const title = page.getByRole("textbox", { name: "Naslov" });

  await expect(photo).toBeInViewport();
  const upload = await photo.boundingBox();
  const titleField = await title.boundingBox();

  expect(upload!.y + upload!.height).toBeLessThan(titleField!.y);
  const chooser = page.waitForEvent("filechooser");

  await photo.click();
  const filePicker = await chooser;

  expect(filePicker.isMultiple()).toBe(true);
  await expect(page.getByRole("button", { name: "Objavi", exact: true })).toBeInViewport();
  await page.getByRole("link", { name: "Odustani" }).click();
  await expect(page).toHaveURL(/\/admin\/objave$/);
});

test("admin lists stay tables in a 1280 px window whose scrollbars take up space", async ({
  page,
}) => {
  await loginAsAdmin(page);
  // The page keeps room for a scrollbar on both sides. That is nothing on macOS and up to
  // 34 px elsewhere, so leave the page the least it can get on any of them.
  const gutters = await page.evaluate(() => innerWidth - document.documentElement.offsetWidth);

  await page.setViewportSize({ width: 1280 - 34 + gutters, height: 800 });

  for (const path of ["/admin/objave", "/admin/vazni-datumi"]) {
    await page.goto(path);
    await expect(page.getByRole("table")).toBeVisible();
    await expectNoHorizontalOverflow(page);
  }
});

test("editors keep unsaved changes and can discard them explicitly", async ({ page }) => {
  await loginAsAdmin(page);
  const trigger = page.getByRole("button", { name: /Admin meni/ });

  await trigger.click();
  const panel = page.getByRole("dialog", { name: "Admin panel" });

  await expect(panel).toBeVisible();
  await expect
    .poll(() =>
      panel.evaluate((element) => {
        const pageLeft = document.documentElement.getBoundingClientRect().left;

        return element.getBoundingClientRect().left - pageLeft;
      }),
    )
    .toBe(0);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await page.goto("/admin/objave/nova?vrsta=obavijest");
  const cancel = page.getByRole("link", { name: "Odustani" });
  const title = page.getByRole("textbox", { name: "Naslov" });

  await title.fill("Sačuvaj ovu izmjenu");
  await cancel.click();
  await page.getByRole("button", { name: "Nastavi uređivati" }).click();
  await expect(title).toHaveValue("Sačuvaj ovu izmjenu");
  await cancel.click();
  await page.getByRole("button", { name: "Odbaci izmjene" }).click();
  await expect(page).toHaveURL(/\/admin\/objave$/);
});

function cardDate(card: Locator) {
  return card.getByText(/^\d{2}\.\d{2}\.\d{4}/);
}

function deleteButton(card: Locator) {
  return card.getByRole("button", { name: /^Obriši/ });
}

function bottomOf(box: { y: number; height: number } | null) {
  return box ? box.y + box.height : NaN;
}
