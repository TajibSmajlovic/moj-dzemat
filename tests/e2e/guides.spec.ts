import { href } from "react-router";

import { expect } from "@playwright/test";

import { DEATH_GUIDE, removeGuides, resetGuides } from "./fixtures/seed-guides";
import { loginAsAdmin } from "./utils/admin";
import { expectNoHorizontalOverflow } from "./utils/layout";
import { test } from "./utils/test";

const PHONE = { width: 390, height: 844 };

test.beforeEach(resetGuides);
test.afterEach(removeGuides);

test.describe("visitors", () => {
  test.use({ viewport: PHONE });

  test("find who to call from the bottom bar and can still ask a question", async ({ page }) => {
    await page.goto(href("/"));
    await page
      .getByRole("navigation", { name: "Mobilna navigacija" })
      .getByRole("link", { name: "Vodič" })
      .click();
    await expect(page.getByRole("heading", { level: 1, name: "Vodič" })).toBeVisible();
    await page.getByRole("link", { name: DEATH_GUIDE.title }).click();

    await expect(page.getByRole("heading", { level: 1, name: DEATH_GUIDE.title })).toBeVisible();
    const call = page.getByRole("link", { name: /^Nazovi: +Imam.*\+387 61 000 000$/ });

    await expect(call).toBeInViewport({ ratio: 1 });
    await expect(call).toHaveAttribute("href", "tel:+38761000000");
    await expectNoHorizontalOverflow(page);

    await page.getByRole("link", { name: "Postavi pitanje" }).click();
    await expect(page.getByRole("dialog").getByLabel("Vaše pitanje")).toBeVisible();
  });

  test("find guides and answers in one part of the homepage", async ({ page }) => {
    await page.goto(href("/"));
    const guide = page.getByRole("region", { name: "Vodič" });

    await expect(guide.getByRole("link", { name: /^E2E/ })).toHaveText([
      DEATH_GUIDE.title,
      "E2E kako zakazati šerijatsko vjenčanje",
      "E2E kako upisati dijete u mekteb",
    ]);
    await guide.locator("summary").first().click();
    await expect(guide.getByRole("link", { name: "Otvori", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pitanja i odgovori" })).toBeHidden();
    await expectNoHorizontalOverflow(page);

    await guide.getByRole("link", { name: "Postavite pitanje" }).click();
    await expect(page.getByRole("dialog").getByLabel("Vaše pitanje")).toBeVisible();
  });

  test("open a question under its old address with the guide marked in the bar", async ({
    page,
  }) => {
    await page.goto("/pitanja-i-odgovori");
    await expect(page).toHaveURL(/\/vodic$/);

    const question = page.getByRole("region", { name: "Odgovorena pitanja" }).locator("details");

    await question.first().locator("summary").click();
    await question.first().getByRole("link", { name: "Otvori", exact: true }).click();
    await expect(page).toHaveURL(/\/pitanja-i-odgovori\/[\w-]+$/);
    await expect(
      page
        .getByRole("navigation", { name: "Mobilna navigacija" })
        .getByRole("link", { name: "Vodič" }),
    ).toHaveAttribute("aria-current", "page");
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("read the steps and see the numbers", async ({ page }) => {
      await page.goto(href("/vodic"), { waitUntil: "load" });
      await page.getByRole("link", { name: DEATH_GUIDE.title }).click();
      await expect(page.getByText("Neka doktor potvrdi smrt.")).toBeVisible();
      await expect(page.getByRole("link", { name: /^Nazovi: +Odbor džemata/ })).toBeVisible();
    });
  });
});

test.describe("editors", () => {
  test.use({ viewport: PHONE });

  test("fill in a prepared text, add who to call and publish it", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(href("/admin/vodic/novi"));
    await page.getByRole("link", { name: "Članarina" }).click();
    const title = page.getByLabel("Naslov", { exact: true });

    await expect(title).toHaveValue("Kako platiti članarinu");
    await title.fill("E2E članarina");
    await expect(page.getByRole("checkbox", { name: /^Odbor džemata/ })).toBeChecked();
    await page.getByRole("button", { name: "Novi kontakt" }).click();
    const panel = page.getByRole("dialog");

    await panel.getByLabel("Ko je to").fill("E2E blagajnik");
    await panel.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(
      panel.getByText("Unesite broj. Posjetioci ga zovu iz upute ili s projekta."),
    ).toBeVisible();
    await panel.getByLabel("Telefon").fill("+387 61 000 002");
    await panel.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(panel).toBeHidden();
    await expect(page.getByRole("checkbox", { name: /^E2E blagajnik/ })).toBeChecked();
    await expect(title).toHaveValue("E2E članarina");

    await page.getByRole("button", { name: "Sačuvaj bez objave" }).click();
    await expect(page.getByText("Nacrt je sačuvan.")).toBeVisible();

    await page.getByRole("button", { name: "Sačuvaj i objavi" }).click();
    await expect(page.getByText("Dopunite ili obrišite mjesta označena sa")).toBeVisible();

    const editor = page.getByRole("textbox", { name: "Uputa" });

    await editor.fill("Članarinu primamo poslije džume.");
    await expect(
      page.getByText("Unesite dan kad je neko odgovoran potvrdio da je sve tačno."),
    ).toBeVisible();
    await page.getByLabel("Zadnji put provjereno").fill("2026-01-15");
    await page.getByRole("button", { name: "Sačuvaj i objavi" }).click();
    await expect(page.getByText("Uputa je objavljena.")).toBeVisible();

    await page.getByRole("link", { name: "Javna stranica" }).click();
    await expect(page).toHaveURL(/\/vodic\/e2e-clanarina$/);
    await expect(page.getByText("Članarinu primamo poslije džume.")).toBeVisible();
    await expect(page.getByRole("link", { name: /^Nazovi: +Odbor džemata/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Nazovi: +E2E blagajnik/ })).toBeVisible();

    await page.goto(href("/admin/vodic/novi"));
    await expect(page.getByRole("link", { name: "Druga tema" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Članarina", exact: true })).toBeHidden();
    await page.getByRole("link", { name: "E2E članarina" }).click();
    await expect(page.getByRole("checkbox", { name: /^E2E blagajnik/ })).toBeChecked();
  });

  test("keep unsaved text while contacts change on the contact page", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(href("/admin/vodic"));
    await page.getByRole("link", { name: DEATH_GUIDE.title }).click();
    const summary = page.getByLabel("Kratak opis");

    await summary.fill("Još nije sačuvano");

    const changes: Record<string, Record<string, string>> = {
      "E2E gasalka": {
        intent: "save-contact",
        id: "e2e-imam",
        role: "Imam",
        phone: "+387 61 000 009",
      },
      "E2E muallima": { intent: "reorder", order: "e2e-odbor,e2e-imam" },
      "E2E blagajnik": { intent: "delete-contact", id: "e2e-odbor" },
    };

    for (const [added, form] of Object.entries(changes)) {
      const changed = await page.context().request.post(href("/admin/kontakt"), { form });

      expect(changed.ok()).toBe(true);
      await page.getByRole("button", { name: "Novi kontakt" }).click();
      const panel = page.getByRole("dialog");

      await panel.getByLabel("Ko je to").fill(added);
      await panel.getByLabel("Telefon").fill("+387 61 000 003");
      await panel.getByRole("button", { name: "Sačuvaj" }).click();
      await expect(page.getByRole("checkbox", { name: added })).toBeChecked();
      await expect(summary).toHaveValue("Još nije sačuvano");
    }

    await expect(page.getByRole("checkbox", { name: /^Imam.*009$/ })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: /^Odbor džemata/ })).toBeHidden();
  });

  test("leave without a warning after saving only a new choice of contacts", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(href("/admin/vodic"));
    await page.getByRole("link", { name: DEATH_GUIDE.title }).click();
    await page.getByRole("checkbox", { name: /^Odbor džemata/ }).uncheck();
    await page.getByRole("button", { name: "Sačuvaj izmjene" }).click();
    await expect(page.getByText("Izmjene su sačuvane.")).toBeVisible();
    await page.getByRole("link", { name: "Nazad na vodič" }).click();
    await expect(page).toHaveURL(/\/admin\/vodic$/);
  });

  test("put the most needed guide first", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(href("/admin/vodic"));
    await page.getByRole("button", { name: "Promijeni redoslijed" }).click();
    const saved = page.waitForResponse((response) => response.request().method() === "POST");

    await page.getByRole("button", { name: /mekteb.* gore|gore.*mekteb/i }).click();
    await saved;
    await page.goto(href("/vodic"));
    await expect(page.locator('main a[href^="/vodic/e2e-"]')).toHaveText([
      /E2E kad neko umre/,
      /E2E kako upisati dijete u mekteb/,
      /E2E kako zakazati šerijatsko vjenčanje/,
    ]);
  });
});
