import { expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { loginAsAdmin } from "./utils/admin";
import { test } from "./utils/test";

test("staff dialogs open in the center and return focus to the list", async ({ page }) => {
  await loginAsAdmin(page);

  for (const [section, label] of [
    ["Korisnici", "Pozovi korisnika"],
    ["Uloge", "Nova uloga"],
  ] as const) {
    await page.getByRole("link", { name: section, exact: true }).click();
    const open = page.getByRole("link", { name: label });
    const dialog = page.getByRole("dialog", { name: label });

    await open.click();
    await expect(dialog.getByRole("textbox")).toBeFocused();
    const margins = await dialog.evaluate((element) => {
      const { top, left, right, bottom } = element.getBoundingClientRect();

      return { top, left, right: innerWidth - right, bottom: innerHeight - bottom };
    });

    expect(margins.left).toBeGreaterThan(0);
    expect(margins.top).toBeGreaterThan(0);
    expect(margins.left).toBeCloseTo(margins.right, 0);
    expect(margins.top).toBeCloseTo(margins.bottom, 0);
    await page.keyboard.press("Escape");
    await expect(open).toBeFocused();
  }
});

test("an invited project manager can set a password and loses the session when access changes", async ({
  page,
  browser,
  baseURL,
}) => {
  await loginAsAdmin(page);
  const address = "projekti-" + randomUUID() + "@example.test";
  const name = "Radovi";

  await page.getByRole("link", { name: "Uloge", exact: true }).click();
  await page.getByRole("link", { name: "Nova uloga" }).click();
  await page.getByLabel("Naziv uloge").fill(name);
  await page.getByRole("checkbox", { name: /^Projekti/ }).check();
  await page.getByRole("button", { name: "Sačuvaj" }).click();
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Korisnici", exact: true }).click();
  await page.getByRole("link", { name: "Pozovi korisnika" }).click();
  await page.getByLabel("E-mail").fill(address);
  await page.getByRole("checkbox", { name: /^Radovi/ }).check();
  await page.getByRole("button", { name: "Pošalji poziv" }).click();
  const account = page.getByRole("link", { name: address });

  await expect(account).toBeVisible();
  await account.click();
  await page.getByRole("link", { name: "Ponovi poziv" }).click();
  await page.getByRole("button", { name: "Ponovi poziv" }).click();
  await expect(page).toHaveURL("/admin/korisnici");

  const invited = await browser.newPage({ baseURL, serviceWorkers: "block" });

  try {
    await invited.goto("/dev/last-email");
    await invited.getByRole("link", { name: "Otvori reset link" }).click();
    const password = randomUUID();

    await invited.getByLabel("Nova lozinka").fill(password);
    await invited.getByLabel("Potvrdite lozinku").fill(password);
    await invited.getByRole("button", { name: "Sačuvaj i prijavi se" }).click();
    await expect(invited).toHaveURL("/admin/projekti");
    await expect(
      invited.getByRole("navigation", { name: "Admin sekcije" }).getByRole("link"),
    ).toHaveText(["Projekti"]);
    const deniedWrite = await invited.request.post("/admin/uloge", {
      form: { intent: "save", name: "Neovlašteno", permissions: "content" },
    });

    expect(deniedWrite.status()).toBe(403);
    const deniedRead = await invited.goto("/admin/objave");

    expect(deniedRead?.status()).toBe(403);
    await account.click();
    await page.getByRole("checkbox", { name: /^Imam/ }).check();
    await page.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(page).toHaveURL("/admin/korisnici");
    await invited.goto("/admin/projekti");
    await expect(invited).toHaveURL(/\/prijava\?/);
  } finally {
    await invited.close();
  }
});
