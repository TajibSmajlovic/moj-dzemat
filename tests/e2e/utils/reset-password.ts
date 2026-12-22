import { href } from "react-router";

import { expect, type Page } from "@playwright/test";

type ResetOptions = {
  email: string;
  newPassword: string;
};

export async function resetPasswordViaDevInbox(page: Page, { email, newPassword }: ResetOptions) {
  await page.goto(href("/zaboravljena-lozinka"));
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Pošalji link" }).click();

  // The success screen is identical regardless of whether the email
  // exists (the route is intentionally constant-time-ish at the UI).
  await expect(page.getByRole("heading", { name: "Provjerite e-mail" })).toBeVisible();

  // The email is delivered after the response, so reload until it arrives.
  await page.goto(href("/dev/last-email"));
  await expect
    .poll(
      async () => {
        await page.reload();

        return page.getByText("Reset link prepoznat").isVisible();
      },
      { timeout: 10_000 },
    )
    .toBe(true);

  await page.getByRole("link", { name: "Otvori reset link" }).click();
  await expect(page).toHaveURL(new RegExp("/nova-lozinka/"));
  await page.getByLabel("Nova lozinka").fill(newPassword);
  await page.getByLabel("Potvrdite lozinku").fill(newPassword);
  await page.getByRole("button", { name: "Sačuvaj i prijavi se" }).click();

  await expect(page).toHaveURL(new RegExp(`${href("/admin/objave")}$`));
}
