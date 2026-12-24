import { href } from "react-router";

import { expect, type Page } from "@playwright/test";

import {
  adminEventHref,
  adminEventsHref,
  adminNewPostHref,
  postHref,
  postsArchiveHref,
} from "../../app/features/posts/post-routes";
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

const dates = (page: Page) => page.getByRole("region", { name: "Kada i gdje" });

/** One of several dates. A single one has no name of its own. */
function eventRow(page: Page, number: number) {
  return dates(page).getByRole("group", { name: `Termin ${number}` });
}

test.describe("event times in posts", () => {
  test.afterEach(async () => {
    await prisma.post.deleteMany({ where: { slug: { startsWith: SLUG } } });
  });

  test("an editor enters a two-day event once and corrects it later", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(adminNewPostHref({ type: "dogadjaj" }));
    await fillPostForm(page, {
      title: "Upis u novu mektebsku godinu",
      slug: SLUG,
      body: "Pozivamo svu djecu.",
      publish: true,
    });

    const only = dates(page);

    await only.getByLabel("Datum").fill(dayFromToday(10));
    await only.getByLabel("Od", { exact: true }).fill("09:00");
    await only.getByLabel("Do (nije obavezno)").fill("13:00");
    await only.getByLabel("Mjesto").fill("Mekteb, prizemlje");
    await only.getByLabel("Podsjetnik pretplatnicima").selectOption({
      label: "Dan ranije u 18:00",
    });
    await expect(only.getByText(/^Šalje se .* u 18:00/)).toBeVisible();

    await page.getByRole("button", { name: "Još jedan termin" }).click();
    const first = eventRow(page, 1);
    const second = eventRow(page, 2);

    await expect(second.getByLabel("Datum")).toHaveValue(dayFromToday(11));
    await expect(second.getByLabel("Od", { exact: true })).toHaveValue("09:00");
    await expect(second.getByLabel("Do (nije obavezno)")).toHaveValue("13:00");
    await expect(second.getByLabel("Mjesto")).toHaveValue("Mekteb, prizemlje");
    await expect(second.getByLabel("Podsjetnik pretplatnicima")).toHaveValue("none");
    await expect(first.getByLabel("Datum")).toHaveValue(dayFromToday(10));

    await page.getByRole("switch", { name: "Primaj prijave" }).click();
    await expect(page.getByLabel("Prijave traju do")).toHaveValue(dayFromToday(9));

    await page.getByRole("button", { name: "Objavi", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Upis u novu mektebsku godinu" })).toBeVisible();

    const post = await prisma.post.findUniqueOrThrow({ where: { slug: SLUG } });

    // Saving leads to the page of the event, which has its sign-ups.
    await expect(page).toHaveURL(adminEventHref(post.id));
    await page.getByRole("link", { name: "Uredi", exact: true }).click();
    await expect(
      page
        .getByRole("navigation", { name: "Admin sekcije" })
        .getByRole("link", { name: "Događaji", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(first.getByLabel("Podsjetnik pretplatnicima")).toHaveValue("previous");
    await expect(page.getByText("Provjerite i tekst i sliku, da piše isto.")).toHaveCount(0);
    await page.getByRole("button", { name: "Ukloni: Termin 1" }).click();
    await expect(first).toHaveCount(0);
    await expect(only.getByLabel("Datum")).toHaveValue(dayFromToday(11));
    await expect(page.getByText(/^Novi rok za prijave: /)).toBeVisible();

    await only.getByLabel("Vrijeme").selectOption({ label: "Poslije jacije" });
    await expect(only.getByLabel("Od", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Provjerite i tekst i sliku, da piše isto.")).toBeVisible();
    await page.getByRole("button", { name: "Sačuvaj izmjene" }).click();
    await expect(page.getByRole("heading", { name: "Upis u novu mektebsku godinu" })).toBeVisible();

    await expect
      .poll(() => prisma.postEvent.findMany({ where: { postId: post.id } }))
      .toMatchObject([{ afterPrayer: "jacija", startMinute: null, location: "Mekteb, prizemlje" }]);
  });

  test("mistakes stay on their field and Enter never adds a row", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(adminNewPostHref({ type: "dogadjaj" }));
    await fillPostForm(page, { title: "Predavanje", slug: SLUG, body: "Dobro došli." });

    const row = dates(page);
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
    await expect(page.getByRole("heading", { name: "Predavanje" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Objavi" })).toBeVisible();
  });

  test("an announcement becomes an event without losing what was typed", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(adminNewPostHref({ type: "obavijest" }));
    await fillPostForm(page, { title: "Mevlud", slug: SLUG, body: "Pozivamo vas." });
    await page.getByRole("button", { name: "Pretvori u događaj" }).click();

    await expect(page.getByRole("heading", { name: "Novi događaj" })).toBeVisible();
    await expect(page.getByLabel("Vrsta")).toHaveValue("dogadjaj");
    await expect(page.getByRole("textbox", { name: "Naslov" })).toHaveValue("Mevlud");
    await expect(dates(page).getByLabel("Datum")).toBeFocused();

    // Without a date it is saved, but cannot be published yet.
    await page.getByRole("button", { name: "Datum još ne znam" }).click();
    await page.getByRole("button", { name: "Sačuvaj", exact: true }).click();
    await expect(page.getByText("Događaj još nema datum.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Objavi" })).toHaveCount(0);

    await page.getByRole("link", { name: "Događaji", exact: true }).first().click();
    await expect(page).toHaveURL(adminEventsHref());
    await expect(
      page.getByRole("region", { name: "Neobjavljeno" }).getByRole("link", { name: "Mevlud" }),
    ).toBeVisible();
  });

  test("a visitor finds, opens and saves an event without JavaScript", async ({
    browser,
    baseURL,
  }) => {
    const title = "E2E upis u mekteb";
    const post = await createPost({
      title,
      slug: SLUG,
      type: "dogadjaj",
      body: "<p>Dobro došli.</p>",
    });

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

      await row.getByRole("button", { name: /^U kalendar/ }).click();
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
      await events
        .filter({ hasText: "Poslije jacije" })
        .getByRole("button", { name: /^U kalendar/ })
        .click();
      await expect(page.getByRole("link", { name: "iPhone i drugi kalendari" })).toBeInViewport({
        ratio: 1,
      });
      await expectNoHorizontalOverflow(page);

      await page.goto(href("/"));
      await page.getByRole("link", { name: "Svi događaji" }).click();
      await expect(page).toHaveURL(postsArchiveHref({ activeType: "dogadjaj" }));
      const upcoming = page.getByRole("region", { name: "Naredni" });

      await expect(upcoming.getByRole("link", { name: title })).toBeVisible();
      await expect(upcoming.getByText(/^2 termina, do /)).toBeVisible();
    } finally {
      await context.close();
    }
  });
});
