import { href } from "react-router";

import { expect, type Page } from "@playwright/test";

import { adminNewPostHref, adminPostHref, postHref } from "../../app/features/posts/post-routes";
import { dateToYmd, getTodayYmd, ymdToUtcDate } from "../../app/lib/date";
import { DAY_MS } from "../../app/lib/time";
import { prisma } from "../../app/server/db.server";
import { createPost, createPostEvent } from "../factories";
import { loginAsAdmin } from "./utils/admin";
import { expectNoHorizontalOverflow } from "./utils/layout";
import { fillPostForm } from "./utils/post-form";
import { test } from "./utils/test";

const SLUG = "e2e-termini";

function dayFromToday(offset: number): string {
  return dateToYmd(ymdToUtcDate(getTodayYmd())!.getTime() + offset * DAY_MS);
}

function eventRow(page: Page, number: number) {
  return page.getByRole("group", { name: `Termin ${number}` });
}

test.describe("event times in posts", () => {
  test.afterEach(async () => {
    await prisma.post.deleteMany({ where: { slug: { startsWith: SLUG } } });
  });

  test("an editor enters a two-day event once and corrects it later", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(adminNewPostHref({ type: "obavijest" }));
    await fillPostForm(page, {
      title: "Upis u novu mektebsku godinu",
      slug: SLUG,
      body: "Pozivamo svu djecu.",
      publish: true,
    });

    await page.getByRole("button", { name: "Dodaj termin" }).click();
    const first = eventRow(page, 1);

    await first.getByLabel("Datum").fill(dayFromToday(10));
    await first.getByLabel("Od", { exact: true }).fill("09:00");
    await first.getByLabel("Do (nije obavezno)").fill("13:00");
    await first.getByLabel("Mjesto").fill("Mekteb, prizemlje");
    await first.getByLabel("Podsjetnik pretplatnicima").selectOption({
      label: "Dan ranije u 18:00",
    });
    await expect(first.getByText(/^Šalje se .* u 18:00/)).toBeVisible();

    await page.getByRole("button", { name: "Dodaj još jedan termin" }).click();
    const second = eventRow(page, 2);

    await expect(second.getByLabel("Datum")).toHaveValue(dayFromToday(11));
    await expect(second.getByLabel("Od", { exact: true })).toHaveValue("09:00");
    await expect(second.getByLabel("Do (nije obavezno)")).toHaveValue("13:00");
    await expect(second.getByLabel("Mjesto")).toHaveValue("Mekteb, prizemlje");
    await expect(second.getByLabel("Podsjetnik pretplatnicima")).toHaveValue("none");
    await expect(first.getByLabel("Datum")).toHaveValue(dayFromToday(10));

    await page.getByRole("button", { name: "Objavi", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Upis u novu mektebsku godinu" })).toBeVisible();

    const post = await prisma.post.findUniqueOrThrow({ where: { slug: SLUG } });

    await page.goto(adminPostHref(post.id));
    await expect(first.getByLabel("Podsjetnik pretplatnicima")).toHaveValue("previous");
    await expect(page.getByText("Provjerite i tekst i sliku objave.")).toHaveCount(0);
    await page.getByRole("button", { name: "Ukloni termin 1" }).click();
    await expect(eventRow(page, 2)).toHaveCount(0);
    await expect(first.getByLabel("Datum")).toHaveValue(dayFromToday(11));

    await first.getByLabel("Vrijeme").selectOption({ label: "Poslije jacije" });
    await expect(first.getByLabel("Od", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Provjerite i tekst i sliku objave.")).toBeVisible();
    await page.getByRole("button", { name: "Sačuvaj izmjene" }).click();
    await expect(page.getByRole("heading", { name: "Upis u novu mektebsku godinu" })).toBeVisible();

    await expect
      .poll(() => prisma.postEvent.findMany({ where: { postId: post.id } }))
      .toMatchObject([{ afterPrayer: "jacija", startMinute: null, location: "Mekteb, prizemlje" }]);
  });

  test("mistakes stay on their field and Enter never adds a row", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(adminNewPostHref({ type: "obavijest" }));
    await fillPostForm(page, { title: "Predavanje", slug: SLUG, body: "Dobro došli." });
    await page.getByRole("button", { name: "Dodaj termin" }).click();

    const row = eventRow(page, 1);
    const title = page.getByRole("textbox", { name: "Naslov" });

    await title.press("Enter");
    await expect(row.getByText("Datum je obavezan.")).toBeVisible();
    await expect(eventRow(page, 2)).toHaveCount(0);

    await row.getByLabel("Datum").fill(dayFromToday(-300));
    await row.getByLabel("Od", { exact: true }).fill("18:00");
    await title.press("Enter");
    await expect(row.getByText("Datum je prošao. Provjerite godinu.")).toBeVisible();
    await expect(title).toHaveValue("Predavanje");

    await row.getByLabel("Datum").fill(dayFromToday(3));
    await title.press("Enter");
    await expect(page.getByText("Pregled sačuvane verzije")).toBeVisible();
  });

  test("a visitor finds, opens and saves an event without JavaScript", async ({
    browser,
    baseURL,
  }) => {
    const title = "E2E upis u mekteb";
    const post = await createPost({ title, slug: SLUG, body: "<p>Dobro došli.</p>" });

    await createPostEvent({
      postId: post.id,
      day: dayFromToday(3),
      startMinute: 540,
      endMinute: 780,
      location: "Mekteb, prizemlje",
    });
    await createPostEvent({ postId: post.id, day: dayFromToday(4), afterPrayer: "jacija" });

    const context = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
      javaScriptEnabled: false,
      serviceWorkers: "block",
    });
    const page = await context.newPage();

    try {
      await page.goto(href("/"));
      const row = page
        .getByRole("region", { name: "Događaji i važni datumi" })
        .getByRole("listitem")
        .filter({ hasText: title });

      await expect(row).toHaveCount(1);
      await expect(row.getByText("09:00–13:00")).toBeVisible();
      await expect(row.getByText("Mekteb, prizemlje")).toBeVisible();
      await expect(row.getByText(/^Još jedan termin: /)).toBeVisible();

      await row.getByText("Dodaj u kalendar").click();
      const file = row.getByRole("link", { name: "iPhone i drugi kalendari" });
      const google = row.getByRole("link", { name: "Google kalendar" });

      await expect(google).toHaveAttribute("href", /^https:\/\/calendar\.google\.com\//);
      const response = await page.request.get((await file.getAttribute("href"))!);

      expect(response.headers()["content-type"]).toBe("text/calendar; charset=utf-8");
      expect(await response.text()).toContain(`SUMMARY:${title}`);
      await expectNoHorizontalOverflow(page);

      await row.getByRole("link", { name: title }).click();
      await expect(page).toHaveURL(postHref(SLUG));
      const events = page.getByRole("region", { name: "Termini" }).getByRole("listitem");

      await expect(events.filter({ hasText: "09:00–13:00" })).toBeVisible();
      await expect(events.filter({ hasText: "poslije jacije" })).toBeVisible();
    } finally {
      await context.close();
    }
  });
});
