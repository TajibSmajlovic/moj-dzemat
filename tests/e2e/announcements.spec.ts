import { href } from "react-router";

import { expect, type Page } from "@playwright/test";

import { prisma } from "../../app/server/db.server";
import { SEEDED_ANNOUNCEMENT_MESSAGE } from "./fixtures/seed-announcements";
import { loginAsAdmin } from "./utils/admin";
import { test } from "./utils/test";

const path = href("/admin/obavijesna-traka");
const uniqueMessage = `E2E poruka ${Date.now()} ${"Džuma namaz u 13 sati. ".repeat(20)}`.trim();

async function checkExpandedAlert(page: Page) {
  const banner = await prisma.siteAnnouncement.findFirstOrThrow({
    where: { message: uniqueMessage },
  });
  const reader = await page.context().newPage();

  try {
    await reader.setViewportSize({ width: 568, height: 320 });
    await reader.goto("/?obavijest=" + banner.id);
    await reader.addStyleTag({ content: "html { font-size: 200% !important }" });
    const alert = reader.getByRole("region", { name: "Obavijest zajednice" });

    await expect(alert).toHaveText(uniqueMessage);
    await reader.evaluate(() => window.scrollTo({ top: 1200, behavior: "instant" }));
    await expect(alert).not.toBeInViewport();
  } finally {
    await reader.close();
  }
}

test.describe("admin / obavijesna traka", () => {
  test.afterEach(async ({ page }, { status }) => {
    if (status === "passed") return;

    // Use the admin actions so the server drops its cached public message.
    const seed = await prisma.siteAnnouncement.findFirstOrThrow({
      where: { message: SEEDED_ANNOUNCEMENT_MESSAGE },
    });
    const created = await prisma.siteAnnouncement.findFirst({ where: { message: uniqueMessage } });

    async function restore(intent: "activate" | "delete", id: string) {
      const response = await page.request.post(path, {
        form: { intent, id, version: seed.updatedAt.toISOString() },
        maxRedirects: 0,
      });

      await expect(response).toBeOK();
    }

    if (!seed.isActive) await restore("activate", seed.id);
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

    const dialog = page.getByRole("dialog").filter({ hasText: "Nova poruka" });

    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Poruka").focus();
    await dialog.getByLabel("Aktivna").check();
    await dialog.getByRole("button", { name: "Sačuvaj" }).click();
    const error = dialog.getByText("Poruka je obavezna.");

    await expect(error).toBeVisible();
    await dialog.getByLabel("Poruka").fill(uniqueMessage);
    await expect(error).toBeHidden();
    await expect(dialog.getByLabel("Aktivna")).toBeChecked();
    const notify = dialog.getByRole("checkbox", { name: "Pošalji obavijest pretplatnicima" });

    await expect(notify).not.toBeChecked();
    await notify.check();

    await dialog.getByRole("button", { name: "Sačuvaj" }).click();

    await expect(page).toHaveURL(path);
    const newRow = page.getByRole("row").filter({ hasText: uniqueMessage });

    await expect(newRow.getByText("Aktivna", { exact: true })).toBeVisible();
    await expect(seedRow.getByText("Neaktivna")).toBeVisible();
    await checkExpandedAlert(page);

    await seedRow.getByRole("button", { name: "Aktiviraj" }).click();
    const activation = page.getByRole("dialog");

    await expect(
      activation.getByRole("checkbox", { name: "Pošalji obavijest pretplatnicima" }),
    ).not.toBeChecked();
    await activation.getByRole("button", { name: "Sačuvaj izmjene" }).click();
    await expect(activation).toBeHidden();

    await expect(seedRow.getByText("Aktivna", { exact: true })).toBeVisible();
    await expect(newRow.getByText("Neaktivna")).toBeVisible();

    // A requested send consumes this banner even with no subscribers.
    await newRow.getByRole("button", { name: "Aktiviraj" }).click();
    await expect(newRow.getByText("Aktivna", { exact: true })).toBeVisible();
    await expect(activation).toBeHidden();
    await seedRow.getByRole("button", { name: "Aktiviraj" }).click();
    await activation.getByRole("checkbox", { name: "Pošalji obavijest pretplatnicima" }).check();
    await activation.getByRole("button", { name: "Sačuvaj izmjene" }).click();
    await expect(activation).toBeHidden();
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
