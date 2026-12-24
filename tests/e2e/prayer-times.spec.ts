import { href } from "react-router";

import { expect } from "@playwright/test";

import { addDaysToYmd, getTodayYmd } from "../../app/lib/date";
import { removePrayerTimes, resetPrayerTimes } from "./fixtures/seed-prayer-times";
import { loginAsAdmin } from "./utils/admin";
import { expectNoHorizontalOverflow } from "./utils/layout";
import { test } from "./utils/test";

test.use({ viewport: { width: 390, height: 844 } });
test.beforeEach(resetPrayerTimes);
test.afterEach(removePrayerTimes);

test("an editor adds teravija and visitors see every time on a small phone", async ({ page }) => {
  const today = getTodayYmd();

  await loginAsAdmin(page);
  await page.goto(href("/admin/namazi"));
  const teravija = page.getByRole("group", { name: "Teravija" });

  await teravija.getByLabel("Vrijeme").fill("19:30");
  await page.getByRole("button", { name: "Sačuvaj izmjene" }).click();
  await expect(teravija.getByText("Unesite dan prve teravije.")).toBeVisible();
  await teravija.getByLabel("Prva teravija").fill(today);
  await teravija.getByLabel("Zadnja teravija").fill(addDaysToYmd(today, 28));
  await page.getByRole("button", { name: "Sačuvaj izmjene" }).click();
  await expect(page.getByText("Vremena namaza su sačuvana.")).toBeVisible();

  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(href("/"));
  const strip = page.getByRole("region", { name: "Namazi u džamiji" });

  await expect(strip.getByText("Namazi u džamiji")).toBeInViewport({ ratio: 1 });
  await expect(strip.getByRole("listitem")).toHaveText([
    "Sabah 06:15",
    /^Džuma 1[23]:00$/,
    "Teravija 19:30",
  ]);

  for (const prayer of await strip.getByRole("listitem").all()) {
    await expect(prayer).toBeInViewport({ ratio: 1 });
  }

  await expectNoHorizontalOverflow(page);
});
