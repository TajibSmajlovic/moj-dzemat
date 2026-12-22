import { href } from "react-router";

import { expect } from "@playwright/test";

import { prisma } from "../../app/server/db.server";
import { SEEDED_ANNOUNCEMENT_MESSAGE } from "./fixtures/seed-announcements";
import { loginAsAdmin } from "./utils/admin";
import { test } from "./utils/test";

const path = href("/admin/obavijesna-traka");
const uniqueMessage = `E2E poruka ${Date.now()}`;

test.describe("admin / obavijesna traka", () => {
  test.afterEach(async ({ page }, { status }) => {
    if (status === "passed") return;

    // Use the admin actions so the server drops its cached public message.
    const seed = await prisma.siteAnnouncement.findFirstOrThrow({
      where: { message: SEEDED_ANNOUNCEMENT_MESSAGE },
    });
    const created = await prisma.siteAnnouncement.findFirst({ where: { message: uniqueMessage } });

    async function restore(intent: "toggle" | "delete", id: string) {
      const response = await page.request.post(path, { form: { intent, id }, maxRedirects: 0 });

      await expect(response).toBeOK();
    }

    if (!seed.isActive) await restore("toggle", seed.id);
    if (created) await restore("delete", created.id);
  });

  test("create + toggle + delete enforces the single-active invariant through the UI", async ({
    page,
  }) => {
    await loginAsAdmin(page);

    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Obavijesna traka");

    const seedRow = page.getByRole("row").filter({ hasText: SEEDED_ANNOUNCEMENT_MESSAGE });

    await expect(seedRow.getByText("Aktivna", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Nova poruka" }).click();

    const sheet = page.getByRole("dialog").filter({ hasText: "Nova poruka" });

    await expect(sheet).toBeVisible();
    await sheet.getByLabel("Poruka").fill(uniqueMessage);
    await sheet.getByLabel("Aktivna").check();

    await sheet.getByRole("button", { name: "Sačuvaj" }).click();

    await expect(page).toHaveURL(path);
    const newRow = page.getByRole("row").filter({ hasText: uniqueMessage });

    await expect(newRow.getByText("Aktivna", { exact: true })).toBeVisible();
    await expect(seedRow.getByText("Neaktivna")).toBeVisible();

    await seedRow.getByRole("button", { name: "Aktiviraj" }).click();

    await expect(seedRow.getByText("Aktivna", { exact: true })).toBeVisible();
    await expect(newRow.getByText("Neaktivna")).toBeVisible();

    await newRow.getByRole("button", { name: "Obriši" }).click();
    const confirm = page.getByRole("alertdialog");

    await expect(confirm.getByRole("heading", { name: "Obrisati poruku na traci?" })).toBeVisible();
    await confirm.getByRole("button", { name: "Obriši poruku" }).click();

    await expect(page.getByText("Poruka na traci je obrisana.")).toBeVisible();
    await expect(newRow).toHaveCount(0);
    await expect(seedRow.getByText("Aktivna", { exact: true })).toBeVisible();
  });
});
