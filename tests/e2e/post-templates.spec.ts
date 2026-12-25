import { href } from "react-router";

import { expect } from "@playwright/test";
import sharp from "sharp";

import { adminNewPostHref, postHref } from "../../app/features/posts/post-routes";
import { prisma } from "../../app/server/db.server";
import { TINY_PNG_BASE64 } from "../helpers/png";
import { loginAsAdmin } from "./utils/admin";
import { fillPostForm } from "./utils/post-form";
import {
  FICTIONAL_ANNOUNCEMENT_LINES,
  FICTIONAL_OBITUARY_LINES,
  renderPoster,
} from "./utils/poster";
import { ADMIN_POST_PREVIEW_URL } from "./utils/posts";
import { test } from "./utils/test";

// The first read loads the OCR engine (about 2.5 MB) into the browser.
const READING_TIMEOUT = 60_000;

const draftSlug = "slike-za-pregled";
const obituarySlug = "rahmetli-becirevic-hadzi-adem-ado";

test.describe("new post templates", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test.afterEach(async () => {
    await prisma.post.deleteMany({ where: { slug: { in: [draftSlug, obituarySlug] } } });
  });

  test.afterAll(async () => {
    await prisma.$disconnect();
  });

  test("a new post starts from the chosen type's template", async ({ page }) => {
    await page.goto(href("/admin/objave/nova"));
    await expect(page.getByRole("heading", { name: "Šta objavljujete?" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveText([
      /^Događaj/,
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
    await expect(page.getByRole("textbox", { name: "Tekst", exact: true })).toHaveText(
      "Tekst hutbe.",
    );
  });

  test("the address follows the title until the editor types one", async ({ page }) => {
    await page.goto(adminNewPostHref({ type: "obavijest" }));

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
    const second = await sharp({
      create: { width: 48, height: 24, channels: 3, background: "green" },
    })
      .png()
      .toBuffer();
    const images = page.locator('input[type="file"][name="images"]');

    await page.goto(adminNewPostHref({ type: "obavijest" }));
    await fillPostForm(page, {
      title: "Slike za pregled",
      slug: draftSlug,
      body: "Tekst sa slikama.",
    });

    await images.setInputFiles({
      name: "prva.png",
      mimeType: "image/png",
      buffer: Buffer.from(TINY_PNG_BASE64, "base64"),
    });
    await images.setInputFiles([
      { name: "druga.png", mimeType: "image/png", buffer: second },
      { name: "IMG_0001.HEIC", mimeType: "image/heic", buffer: Buffer.from("heic") },
    ]);

    await expect(page.getByText("IMG_0001.HEIC: Ovaj format nije podržan.")).toBeVisible();
    await expect(page.getByRole("img", { name: /^Pregled slike/ })).toHaveCount(2);

    await page.setViewportSize({ width: 820, height: 1024 });
    const read = page.getByRole("button", { name: "Prepiši tekst sa slike" }).first();

    await read.scrollIntoViewIfNeeded();
    await expect(read).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", { name: "Ukloni sliku prva.png" }).click();
    await expect(page.getByRole("img", { name: "Pregled slike druga.png" })).toBeVisible();
    await page.getByLabel("Opis slike").fill("Druga fotografija");

    // Rejecting a later selection must not replace the accepted file during submit.
    await images.setInputFiles({
      name: "druga.heic",
      mimeType: "image/heic",
      buffer: Buffer.from("heic"),
    });
    await expect(page.getByText(/druga\.heic: Ovaj format/)).toBeVisible();
    await page.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(page).toHaveURL(ADMIN_POST_PREVIEW_URL);
    const photo = page.getByRole("main").getByRole("img", { name: "Druga fotografija" });

    await expect(photo).toHaveJSProperty("naturalWidth", 48);
    await expect(page.locator('main img[src^="/slike/"]')).toHaveCount(1);
  });

  test("an obituary photo fills the name, address, and photo description", async ({ page }) => {
    test.setTimeout(READING_TIMEOUT + 30_000);

    await page.goto(adminNewPostHref({ type: "smrtovnica" }));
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
    const notes = page.getByText("Sa slike – provjeri");

    await expect(notes).toHaveCount(3);

    for (const note of await notes.all()) {
      const box = await note.boundingBox();

      expect(box?.width).toBeLessThan(200);
    }

    await title.fill("Rahmetli Bećirević (Salih) hadži Adem - Ado");
    await expect(notes).toHaveCount(1);

    await page.getByRole("button", { name: "Objavi", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${postHref(obituarySlug)}$`));
    await expect(
      page.getByRole("img", { name: "Smrtovnica – rahmetli Bećirević (Salih) hadži Adem" }),
    ).toBeVisible();
  });

  test("text from a poster is added to the end of the body", async ({ page }) => {
    test.setTimeout(READING_TIMEOUT + 30_000);

    await page.goto(adminNewPostHref({ type: "obavijest" }));
    await fillPostForm(page, { body: "Uvod." });
    await page.locator('input[type="file"][name="images"]').setInputFiles({
      name: "mevlud.png",
      mimeType: "image/png",
      buffer: await renderPoster(page, FICTIONAL_ANNOUNCEMENT_LINES),
    });

    await page.getByRole("button", { name: "Prepiši tekst sa slike" }).click();
    await expect(page.getByText("Tekst dodan na kraj.")).toBeVisible({ timeout: READING_TIMEOUT });

    await expect(page.getByRole("textbox", { name: "Naslov" })).toHaveValue("Mevlud");
    await expect(page.getByRole("textbox", { name: "Tekst", exact: true })).toHaveText(
      /^Uvod\..*MEVLUD.*Petak, 19\. decembra u 19 sati/s,
    );
  });
});
