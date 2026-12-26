import { href } from "react-router";

import { expect } from "@playwright/test";

import { PUBLIC_POSTS_PAGE_SIZE } from "../../app/lib/pagination";
import { test } from "./utils/test";

test.describe("Opening a post on a phone", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("only visible posts prefetch and an offline visitor can retry the same post", async ({
    page,
    context,
  }) => {
    const requested = new Set<string>();

    page.on("request", (request) => requested.add(new URL(request.url()).pathname));
    await page.goto(href("/objave"));

    const cards = page.getByRole("region", { name: "Lista objava" }).getByRole("link");
    const last = cards.last();
    const firstData = `${await cards.first().getAttribute("href")}.data`;
    const lastData = `${await last.getAttribute("href")}.data`;

    await expect.poll(() => requested.has(firstData)).toBe(true);
    await expect(last).not.toBeInViewport();
    expect(requested.has(lastData)).toBe(false);
    await last.scrollIntoViewIfNeeded();
    await expect.poll(() => requested.has(lastData)).toBe(true);

    const title = await last.innerText();

    await context.setOffline(true);

    try {
      await last.tap();
      await expect(page.getByRole("heading", { name: "Nema internet veze" })).toBeVisible();
    } finally {
      await context.setOffline(false);
    }

    await page.getByRole("link", { name: "Pokušaj ponovo" }).click();
    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  });

  test("a second tap keeps the first request and the card stays busy until the post opens", async ({
    page,
  }) => {
    await page.goto(href("/"));
    const card = page.getByRole("region", { name: "Lista objava" }).getByRole("link").first();
    const title = await card.innerText();
    const path = await card.getAttribute("href");
    const data = `**${path}.data*`;
    let releaseData!: VoidFunction;
    const dataReleased = new Promise<void>((resolve) => {
      releaseData = resolve;
    });

    let requests = 0;

    await page.route(data, async (route) => {
      if (route.request().resourceType() === "fetch") {
        requests++;
        await dataReleased;
      }

      await route.continue();
    });

    try {
      await card.tap();
      await expect(card).toHaveAttribute("aria-busy", "true");
      await card.tap();
      await expect(page.getByRole("progressbar", { name: "Učitavanje stranice" })).toBeVisible();
      await expect(card).toHaveAttribute("aria-busy", "true");
    } finally {
      releaseData();
    }

    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    await expect(page.getByRole("progressbar", { name: "Učitavanje stranice" })).toBeHidden();
    expect(requests).toBe(1);
  });
});

test.describe("Public objave", () => {
  test("loads initial batch, appends on load more, preserves on refresh", async ({ page }) => {
    await page.goto(href("/objave"));

    const items = page.locator('[aria-label="Lista objava"] > *');

    await expect(items).toHaveCount(PUBLIC_POSTS_PAGE_SIZE);
    const initialTitles = await items.getByRole("heading").allTextContents();

    const loadMore = page.getByRole("link", { name: "Učitaj više" });

    await expect(loadMore).toBeVisible();

    await loadMore.click();

    await expect(page).toHaveURL(/\?(.+&)?page=2($|&|#)/);
    await expect(items).toHaveCount(PUBLIC_POSTS_PAGE_SIZE * 2);

    const loadedTitles = await items.getByRole("heading").allTextContents();

    expect(loadedTitles.slice(0, PUBLIC_POSTS_PAGE_SIZE)).toEqual(initialTitles);

    await page.reload();
    await expect(items).toHaveCount(PUBLIC_POSTS_PAGE_SIZE * 2);
  });
});
