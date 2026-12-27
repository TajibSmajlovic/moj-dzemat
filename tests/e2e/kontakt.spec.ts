import { href } from "react-router";

import { expect, type Page } from "@playwright/test";

import { DZEMAT_LOCATION } from "../../app/lib/maps";
import { removeContacts } from "./fixtures/seed-guides";
import { loginAsAdmin } from "./utils/admin";
import { test } from "./utils/test";

test.describe("kontakt", { tag: "@dzemat-config" }, () => {
  test.afterEach(async ({ page }) => {
    await removeContacts();

    // The server caches the public page, so the parts are cleared through its action.
    for (const [section, shown] of [
      ["about", "showAbout"],
      ["reach", "showContact"],
      ["bank", "showBank"],
      ["location", "showLocation"],
    ] as const) {
      const response = await page.context().request.post(href("/admin/kontakt"), {
        form: { intent: "save-section", section, [shown]: "on" },
      });

      // Pathname and ok(), together: an unauthenticated POST follows through to
      // a 2xx login page, and a 400 save stays on this path with ok() false.
      // Either miss would skip the cache reset and leak into a later spec.
      expect(response.ok()).toBe(true);
      expect(new URL(response.url()).pathname).toBe(href("/admin/kontakt"));
    }
  });

  test("hiding the map removes the address and directions from search previews", async ({
    page,
  }) => {
    await loginAsAdmin(page);
    const response = await page.request.post(href("/admin/kontakt"), {
      form: { intent: "save-section", section: "location" },
    });

    expect(response.ok()).toBe(true);
    await page.goto(href("/kontakt"));
    await expect(page.getByRole("link", { name: "Upute do džamije" })).toHaveCount(0);
    await expect(page).not.toHaveTitle(/lokacija džamije/);
    const description = await page.locator('meta[name="description"]').getAttribute("content");

    expect(description).not.toContain("upute za dolazak");
    if (DZEMAT_LOCATION) expect(description).not.toContain(DZEMAT_LOCATION.address);
  });

  test("admin can save contact info and it appears on the public page", async ({
    page,
    browser,
    baseURL,
  }) => {
    await loginAsAdmin(page);

    await page.goto(href("/admin/kontakt"));
    await expect(page.getByRole("heading", { level: 1, name: "Kontakt" })).toBeVisible();

    const uniquePhone = `+38761${String(Date.now()).slice(-6)}`;
    const uniqueAbout = `E2E kontakt opis ${Date.now()}`;

    await page.getByRole("link", { name: "Novi kontakt" }).click();
    await page.getByLabel("Ko je to").fill("E2E imam");
    await page.getByLabel(/^Telefon/).fill(uniquePhone);
    await save(page, "Kontakt je sačuvan.");
    await expect(page.getByRole("listitem").filter({ hasText: "E2E imam" })).toContainText(
      "Na stranici Kontakt",
    );

    await page.getByRole("link", { name: "O džematu", exact: true }).click();
    await page.getByLabel("Tekst o džematu").fill(uniqueAbout);
    await save(page, "Izmjene su sačuvane.");
    await expect(page.getByRole("link", { name: "O džematu", exact: true })).toBeFocused();

    await page.getByRole("link", { name: "E-mail i prijemno vrijeme" }).click();
    await page.getByLabel("E-mail", { exact: true }).fill("kontakt-e2e@example.com");
    await save(page, "Izmjene su sačuvane.");

    await page.getByRole("link", { name: "Žiro račun" }).click();
    await page.getByLabel("IBAN / broj računa").fill("BA391290079401028494");
    await page.getByLabel("Primalac").fill("Džemat E2E");
    await save(page, "Izmjene su sačuvane.");
    await expect(page).toHaveURL(new RegExp(`${href("/admin/kontakt")}$`));

    await page.goto(href("/kontakt"));
    await expect(page.getByRole("heading", { name: "O džematu i kontakt" })).toBeVisible();
    await expect(page.getByText(uniqueAbout)).toBeVisible();
    await expect(page.getByRole("link", { name: uniquePhone })).toBeVisible();
    await expect(page.getByText("BA39 1290 0794 0102 8494")).toBeVisible();

    for (const width of [390, 1440]) {
      const context = await browser.newContext({
        baseURL,
        viewport: { width, height: 1000 },
        javaScriptEnabled: false,
        serviceWorkers: "block",
      });

      try {
        const reader = await context.newPage();

        await reader.goto(href("/kontakt"));
        await expect(reader.getByRole("link", { name: uniquePhone })).toBeVisible();
        await expect(reader.getByText("BA39 1290 0794 0102 8494")).toBeVisible();
        await expect(reader.locator("main header")).toHaveCSS("opacity", "1");
        await expect(reader.getByRole("region", { name: "Kontaktirajte nas" })).toHaveCSS(
          "opacity",
          "1",
        );
        await expect(reader.getByRole("region", { name: "Podaci za uplatu" })).toHaveCSS(
          "opacity",
          "1",
        );
      } finally {
        await context.close();
      }
    }

    await page.goto(href("/"));
    await expect(page.getByRole("heading", { name: "Informacije o džematu" })).toBeVisible();
    const openContact = page.getByRole("link", { name: "Pogledaj kontakt" });

    await expect(openContact).toBeVisible();
    await openContact.click();
    await checkMobileShortcuts(page, uniquePhone);
  });
});

async function save(page: Page, message: string) {
  const panel = page.getByRole("dialog");

  await panel.getByRole("button", { name: "Sačuvaj" }).click();
  await expect(page.getByText(message).last()).toBeVisible();
  await expect(panel).toBeHidden();
}

async function checkMobileShortcuts(page: Page, phone: string) {
  const shortcuts = page.locator("main header");

  await expect(shortcuts).toHaveCSS("opacity", "1");

  await expect(shortcuts.getByRole("link", { name: "Pozovi: E2E imam" })).toHaveAttribute(
    "href",
    `tel:${phone}`,
  );
  await expect(shortcuts.getByRole("link", { name: "Pošalji e-mail" })).toHaveAttribute(
    "href",
    "mailto:kontakt-e2e@example.com",
  );

  if (DZEMAT_LOCATION) {
    await expect(shortcuts.getByRole("link", { name: "Upute do džamije" })).toHaveAttribute(
      "href",
      DZEMAT_LOCATION.directionsUrl,
    );
  }

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const buttons = await shortcuts.getByRole("link").evaluateAll((links) =>
      links.map((link) => {
        const { top, width, height, right } = link.getBoundingClientRect();

        return { top, width, height, right };
      }),
    );

    const first = buttons[0];

    if (!first) throw new Error("Expected public contact actions");

    for (const button of buttons) {
      expect(button.top).toBe(first.top);
      expect(button.width).toBeCloseTo(first.width, 1);
      expect(button.height).toBeGreaterThanOrEqual(44);
      expect(button.right).toBeLessThanOrEqual(width);
    }
  }
}
