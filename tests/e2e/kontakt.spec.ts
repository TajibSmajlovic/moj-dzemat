import { href } from "react-router";

import { expect, type BrowserContext, type Page } from "@playwright/test";

import { DZEMAT_LOCATION } from "../../app/lib/maps";
import { loginAsAdmin } from "./utils/admin";
import { test } from "./utils/test";

async function omitExternalMap(context: BrowserContext) {
  // The saved contact data must not depend on Google Maps finishing a network request.
  await context.route("https://www.google.com/maps?**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Test map</title>" }),
  );
}

test.describe("kontakt", () => {
  test.afterEach(async ({ page }) => {
    // Authenticated tests clear the singleton through its action so the
    // server-side public cache is invalidated for subsequent specs.
    const response = await page.context().request.post(href("/admin/kontakt"), {
      form: {
        intent: "save",
        showAbout: "on",
        showContact: "on",
        showImam: "on",
        showBoard: "on",
        showBank: "on",
        showLocation: "on",
      },
    });

    // Pathname and ok(), together: an unauthenticated POST follows through to
    // a 2xx login page, and a 400 save stays on this path with ok() false.
    // Either miss would skip the cache reset and leak into a later spec.
    expect(response.ok()).toBe(true);
    expect(new URL(response.url()).pathname).toBe(href("/admin/kontakt"));
  });

  test("admin can save contact info and it appears on the public page", async ({
    page,
    browser,
    baseURL,
  }) => {
    await omitExternalMap(page.context());
    await loginAsAdmin(page);

    await page.goto(href("/admin/kontakt"));
    await expect(page.getByRole("heading", { level: 1, name: "Kontakt" })).toBeVisible();

    const uniquePhone = `+38761${String(Date.now()).slice(-6)}`;
    const uniqueAbout = `E2E kontakt opis ${Date.now()}`;

    await page.getByLabel("Tekst o džematu").fill(uniqueAbout);
    await page.getByLabel("Telefon", { exact: true }).fill(uniquePhone);
    await page.getByLabel("E-mail", { exact: true }).fill("kontakt-e2e@example.com");
    await page.getByLabel("IBAN / broj računa").fill("BA391290079401028494");
    await page.getByLabel("Primalac").fill("Džemat E2E");

    await page.getByRole("button", { name: "Spremi izmjene" }).click();
    await expect(page.getByText("Kontakt informacije su uspješno sačuvane.")).toBeVisible();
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
        await omitExternalMap(context);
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

async function checkMobileShortcuts(page: Page, phone: string) {
  const shortcuts = page.locator("main header");

  await expect(shortcuts).toHaveCSS("opacity", "1");

  await expect(shortcuts.getByRole("link", { name: "Pozovi" })).toHaveAttribute(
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
