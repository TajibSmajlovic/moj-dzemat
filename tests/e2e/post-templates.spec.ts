import { href } from "react-router";

import { expect, test } from "@playwright/test";

import { adminNewPostHref, postHref } from "../../app/features/posts/post-routes";
import { TINY_PNG_BASE64 } from "../helpers/png";
import { loginAsAdmin } from "./utils/admin";
import { fillPostForm } from "./utils/post-form";
import {
  FICTIONAL_ANNOUNCEMENT_LINES,
  FICTIONAL_OBITUARY_LINES,
  renderPoster,
} from "./utils/poster";
import { ADMIN_POST_PREVIEW_URL } from "./utils/posts";

// The first read loads the OCR engine (about 2.5 MB) into the browser.
const READING_TIMEOUT = 60_000;

function png(name: string) {
  return { name, mimeType: "image/png", buffer: Buffer.from(TINY_PNG_BASE64, "base64") };
}

test.describe("new post templates", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test("a new post starts from the chosen type's template", async ({ page }) => {
    await page.goto(href("/admin/objave/nova"));
    await expect(page.getByRole("heading", { name: "Šta objavljujete?" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveText([
      /^Obavijest/,
      /^Hutba/,
      /^Sergija/,
      /^Priča/,
      /^Smrtovnica/,
    ]);

    await page.getByRole("link", { name: /^Hutba/ }).click();
    await expect(page.getByRole("heading", { name: "Nova hutba" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Naslov" })).toHaveValue("Hutba - ");

    await fillPostForm(page, { body: "Tekst hutbe." });
    await page.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(page.getByText("Dopunite naslov.")).toBeVisible();

    await page.getByLabel("Vrsta").selectOption("smrtovnica");
    await expect(page.getByRole("heading", { name: "Nova smrtovnica" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Naslov" })).toHaveValue("Rahmetli ");
    await expect(page.getByRole("checkbox", { name: "Objavi odmah" })).toBeChecked();
    await expect(page.getByRole("button", { name: "Objavi", exact: true })).toBeVisible();
    // The body the editor typed stays; only template values give way.
    await expect(page.locator('input[type="hidden"][name="body"]')).toHaveValue(
      "<p>Tekst hutbe.</p>",
    );
  });

  test("the address follows the title until the editor types one", async ({ page }) => {
    await page.goto(adminNewPostHref("obavijest"));

    const slug = page.getByLabel("Dio URL-a");

    await page.getByRole("textbox", { name: "Naslov" }).fill("Međunarodni dan (subota) džemata");
    await expect(slug).toHaveValue("medjunarodni-dan-dzemata");
    await expect(page.getByText("Adresa objave: /objave/medjunarodni-dan-dzemata")).toBeVisible();

    await slug.fill("moj-dan");
    await page.getByRole("textbox", { name: "Naslov" }).fill("Drugi naslov");
    await expect(slug).toHaveValue("moj-dan");

    await page.getByRole("button", { name: "Napravi iz naslova" }).click();
    await expect(slug).toHaveValue("drugi-naslov");
  });

  test("photos accumulate, can be removed, and refused files say why", async ({ page }) => {
    const unique = Date.now();
    const images = page.locator('input[type="file"][name="images"]');

    await page.goto(adminNewPostHref("obavijest"));
    await fillPostForm(page, { title: `Slike ${unique}`, body: "Tekst sa slikama." });

    await images.setInputFiles(png("prva.png"));
    await images.setInputFiles([
      png("druga.png"),
      { name: "IMG_0001.HEIC", mimeType: "image/heic", buffer: Buffer.from("heic") },
    ]);

    await expect(page.getByText("IMG_0001.HEIC: Ovaj format nije podržan.")).toBeVisible();
    await expect(page.getByRole("img", { name: /^Pregled slike/ })).toHaveCount(2);

    await page.getByRole("button", { name: "Ukloni sliku prva.png" }).click();
    await expect(page.getByRole("img", { name: /^Pregled slike/ })).toHaveCount(1);

    await page.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(page).toHaveURL(ADMIN_POST_PREVIEW_URL);
    await expect(page.locator('main img[src^="/slike/"]')).toHaveCount(1);
  });

  test("an obituary photo fills the name, address, and photo description", async ({ page }) => {
    test.setTimeout(READING_TIMEOUT + 30_000);

    await page.goto(adminNewPostHref("smrtovnica"));
    await page.locator('input[type="file"][name="images"]').setInputFiles({
      name: "smrtovnica.jpg",
      mimeType: "image/jpeg",
      buffer: await renderPoster(page, FICTIONAL_OBITUARY_LINES),
    });

    await expect(page.getByText("Ime je pročitano sa fotografije.")).toBeVisible({
      timeout: READING_TIMEOUT,
    });

    const title = page.getByRole("textbox", { name: "Naslov" });

    await expect(title).toHaveValue("Rahmetli Bećirević (Salih) hadži Adem");
    await expect(page.getByLabel("Dio URL-a")).toHaveValue("rahmetli-becirevic-hadzi-adem");
    await expect(page.getByLabel("Opis slike")).toHaveValue(
      "Smrtovnica – rahmetli Bećirević (Salih) hadži Adem",
    );
    await expect(title).toHaveAccessibleDescription(/Sa slike – provjeri/);
    await expect(page.getByText("Sa slike – provjeri")).toHaveCount(3);

    await title.fill("Rahmetli Bećirević (Salih) hadži Adem - Ado");
    await expect(page.getByText("Sa slike – provjeri")).toHaveCount(1);

    await page.getByRole("button", { name: "Objavi", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${postHref("rahmetli-becirevic-hadzi-adem-ado")}$`));
    await expect(
      page.getByRole("img", { name: "Smrtovnica – rahmetli Bećirević (Salih) hadži Adem" }),
    ).toBeVisible();
  });

  test("text from a poster is added to the end of the body", async ({ page }) => {
    test.setTimeout(READING_TIMEOUT + 30_000);

    await page.goto(adminNewPostHref("obavijest"));
    await fillPostForm(page, { body: "Uvod." });
    await page.locator('input[type="file"][name="images"]').setInputFiles({
      name: "mevlud.png",
      mimeType: "image/png",
      buffer: await renderPoster(page, FICTIONAL_ANNOUNCEMENT_LINES),
    });

    await page.getByRole("button", { name: "Prepiši tekst sa slike" }).click();
    await expect(page.getByText("Tekst dodan na kraj.")).toBeVisible({ timeout: READING_TIMEOUT });

    await expect(page.getByRole("textbox", { name: "Naslov" })).toHaveValue("Mevlud");
    await expect(page.locator('input[type="hidden"][name="body"]')).toHaveValue(
      /^<p>Uvod\.<\/p>.*MEVLUD.*Petak, 19\. decembra u 19 sati/s,
    );
  });
});
