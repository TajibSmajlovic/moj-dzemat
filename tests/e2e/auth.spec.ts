import { href } from "react-router";

import { expect } from "@playwright/test";

import { prisma } from "../../app/server/db.server";
import { ensureAdmin } from "./fixtures/seed-admin";
import { ADMIN_EMAIL, loginAsAdmin, submitAdminLogin } from "./utils/admin";
import { resetPasswordViaDevInbox } from "./utils/reset-password";
import { test } from "./utils/test";

test.describe("auth", () => {
  test.afterAll(async () => {
    await prisma.$disconnect();
  });

  test("login returns the editor to the requested page of posts", async ({ page }) => {
    const destination = "/admin/objave?page=2";

    await page.goto(destination);
    await expect(page).toHaveURL(
      (url) => url.pathname === "/prijava" && url.searchParams.get("redirectTo") === destination,
    );
    await submitAdminLogin(page);
    await expect(page).toHaveURL(destination);
    await expect(page.getByText("Stranica 2 od 2")).toBeVisible();
  });

  test("admin can log out via the UI and loses access to admin routes", async ({ page }) => {
    await loginAsAdmin(page);

    await page.getByRole("button", { name: "Odjava" }).click();
    await expect(page).toHaveURL(href("/"));

    await page.goto(href("/admin/objave"));
    await expect(page).toHaveURL(new RegExp(String.raw`${href("/prijava")}\?redirectTo=`));
  });

  test("forgot-password flow emits a reset email captured by /dev/last-email", async ({ page }) => {
    const NEW_PASSWORD = "novaSigurnaLozinka2026";

    try {
      // Reset to a temporary password.
      await resetPasswordViaDevInbox(page, { email: ADMIN_EMAIL, newPassword: NEW_PASSWORD });

      // The reset auto-logs us in, so the admin area proves the new password
      // produced a real session, and logging out proves it can be ended.
      await page.goto(href("/admin/objave"));
      await page.getByRole("button", { name: "Odjava" }).click();
      await expect(page).toHaveURL(href("/"));
    } finally {
      // Restore the seeded password even when something above failed. Every
      // later spec signs in with it, so leaving it changed would turn one
      // failure here into a suite-wide cascade.
      //
      // The restore writes to the database instead of driving the reset flow
      // a second time. Re-running the UI would depend on the very machinery
      // that just failed, and a throw in `finally` would bury the original
      // error. Cookies go too, so the session issued by the reset above does
      // not leak into the next test.
      await ensureAdmin();
      await page.context().clearCookies();
    }
  });
});
