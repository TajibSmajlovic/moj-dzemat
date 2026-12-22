import { href } from "react-router";

import { expect, type Page } from "@playwright/test";

import { prisma } from "../../app/server/db.server";
import {
  COMPLETE_PROJECT,
  FINISHED_PROJECT,
  MINIMAL_PROJECT,
  removeProjects,
  resetProjects,
} from "./fixtures/seed-projects";
import { loginAsAdmin } from "./utils/admin";
import { expectNoHorizontalOverflow } from "./utils/layout";
import { test } from "./utils/test";

const PHONE = { width: 390, height: 844 };
const projectPath = ({ slug }: { slug: string }) => href("/projekti/:slug", { slug });

async function projectId({ slug }: { slug: string }) {
  const { id } = await prisma.project.findUniqueOrThrow({ where: { slug }, select: { id: true } });

  return id;
}

const editorRow = (page: Page, name: string) => page.getByRole("article", { name });

test.beforeEach(resetProjects);
// The navigation gains a link while a project is public, and other specs count the links.
test.afterEach(removeProjects);

test.describe("editors", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE);
    await loginAsAdmin(page);
  });

  test("finish a draft on a phone and publish it", async ({ page }) => {
    await page.goto(href("/admin/projekti/novi"));
    await page.getByLabel("Naziv projekta").fill("E2E nova česma");
    await page.getByRole("button", { name: "Sačuvaj nacrt" }).click();
    await expect(page.getByText("Nacrt je sačuvan.")).toBeVisible();
    await expect(page.getByText("Nacrt", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Sačuvaj i objavi" }).click();
    await expect(page.getByText("Kratak opis je obavezan za objavljivanje.")).toBeVisible();

    await page.getByLabel("Kratak opis").fill("Česma ispred džamije.");
    await page.getByRole("textbox", { name: "O projektu" }).click();
    await page.keyboard.type("Česma s pitkom vodom.");
    await page.getByRole("button", { name: "Sačuvaj i objavi" }).click();
    await expect(page.getByText("Projekat je objavljen.")).toBeVisible();

    await page.getByRole("link", { name: "Javna stranica" }).click();
    await expect(page).toHaveURL(/\/projekti\/e2e-nova-cesma$/);
    await expect(page.getByText("Česma s pitkom vodom.")).toBeVisible();
  });

  test("reorder two active phases", async ({ page }) => {
    await page.goto(href("/admin/projekti/:id/faze", { id: await projectId(COMPLETE_PROJECT) }));
    const names = page.getByRole("list", { name: "Faze projekta" }).getByRole("heading");

    await expect(names).toHaveText(["Projekat i dozvole", "Temelji", "Priključak na vodu", "Krov"]);
    await page.getByRole("button", { name: 'Pomjeri "Temelji" dole' }).click();
    await expect(names).toHaveText(["Projekat i dozvole", "Priključak na vodu", "Temelji", "Krov"]);

    await page.goto(projectPath(COMPLETE_PROJECT));
    await expect(
      page.getByRole("region", { name: "Faze projekta" }).getByRole("heading", { level: 3 }),
    ).toHaveText(["Projekat i dozvole", "Priključak na vodu", "Temelji", "Krov"]);
  });

  test("completing a phase suggests today's date", async ({ page }) => {
    await page.goto(href("/admin/projekti/:id/faze", { id: await projectId(COMPLETE_PROJECT) }));
    await page.getByRole("link", { name: 'Uredi "Krov"' }).click();
    await expect(page.getByLabel("Planirani završetak")).toHaveValue("2028-03-01");
    await page.getByLabel("Status").selectOption("completed");
    await expect(page.getByLabel("Datum završetka")).not.toHaveValue("2028-03-01");
    await page.getByRole("button", { name: "Spremi izmjene" }).click();
    await expect(page.getByText("Faza je sačuvana.")).toBeVisible();
  });

  test("change the total from the list and confirm a correction", async ({ page }) => {
    await page.goto(href("/admin/projekti"));
    const row = editorRow(page, COMPLETE_PROJECT.name);
    const summary = page.getByLabel("Pregled izmjene");

    await row.getByRole("link", { name: "Novi iznos" }).click();
    await page.getByLabel("Ukupno prikupljeno (KM)").fill("15.000");
    await expect(summary).toContainText("12.500 KM");
    await expect(summary).toContainText("+2.500 KM");
    await page.getByRole("button", { name: "Potvrdi stanje" }).click();
    await expect(page.getByText("Stanje je potvrđeno.")).toBeVisible();
    await expect(row).toContainText("15.000 KM od 50.000 KM (30%)");

    await row.getByRole("link", { name: "Novi iznos" }).click();
    await page.getByLabel("Ukupno prikupljeno (KM)").fill("14.000");
    await page.getByRole("button", { name: "Potvrdi stanje" }).click();
    await expect(page.getByText("Novi iznos je manji od trenutnog (15.000 KM).")).toBeVisible();
    await page.getByLabel("Potvrđujem da je novi, manji iznos ispravan").check();
    await page.getByRole("button", { name: "Potvrdi stanje" }).click();
    await expect(row).toContainText("14.000 KM od 50.000 KM (28%)");
  });

  test("publish one post into the news and the gallery", async ({ page }) => {
    await page.goto(href("/admin/projekti"));
    await editorRow(page, COMPLETE_PROJECT.name)
      .getByRole("link", { name: "Dodaj novost" })
      .click();
    await expect(page.getByLabel("Projekat (nije obavezno)")).toHaveValue(
      await projectId(COMPLETE_PROJECT),
    );
    await page.getByRole("textbox", { name: "Naslov" }).fill("E2E divanhana novost iz editora");
    await page.getByRole("textbox", { name: "Tekst" }).click();
    await page.keyboard.type("Zidovi su gotovi.");
    await page.getByRole("checkbox", { name: "Objavi odmah" }).check();
    await page.getByRole("button", { name: "Objavi", exact: true }).click();

    try {
      const projectLink = page.getByRole("link", { name: /Dio projekta/ });

      await expect(projectLink).toContainText(COMPLETE_PROJECT.name);
      await projectLink.click();
      await expect(
        page.getByRole("region", { name: "Novosti" }).getByRole("heading", { level: 3 }).first(),
      ).toHaveText("E2E divanhana novost iz editora");
    } finally {
      await prisma.post.deleteMany({ where: { title: "E2E divanhana novost iz editora" } });
    }
  });

  test("end collecting and keep the total public", async ({ page }) => {
    const id = await projectId(COMPLETE_PROJECT);

    await page.goto(href("/admin/projekti/:id/prikupljanje", { id }));
    await page.getByLabel("Status prikupljanja").selectOption("ended");
    await page.getByRole("button", { name: "Spremi način uplate" }).click();
    await expect(page.getByText("Način uplate je sačuvan.")).toBeVisible();

    await page.goto(projectPath(COMPLETE_PROJECT));
    await expect(page.getByText("12.500 KM")).toBeVisible();
    await expect(page.getByText("Prikupljanje je završeno.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Kako mogu pomoći?" })).toHaveCount(0);
    await page.goto(href("/objave/:slug", { slug: "e2e-divanhana-sergija" }));
    await expect(page.getByRole("link", { name: /Dio projekta/ })).toBeVisible();
    await expect(page.getByText("1290 0794 0102 8494")).toHaveCount(0);
  });

  test("hide a project without hiding its posts", async ({ page }) => {
    await page.goto(href("/admin/projekti"));
    await editorRow(page, COMPLETE_PROJECT.name).getByRole("button", { name: "Sakrij" }).click();
    await page.getByRole("button", { name: "Sakrij projekat" }).click();
    await expect(page.getByText("Projekat je sakriven.")).toBeVisible();

    const response = await page.goto(projectPath(COMPLETE_PROJECT));

    expect(response?.status()).toBe(404);
    expect(await response?.text()).not.toContain(COMPLETE_PROJECT.name);
    await page.goto(href("/objave/:slug", { slug: "e2e-divanhana-planovi" }));
    await expect(page.getByRole("heading", { name: "E2E prvi planovi divanhane" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Dio projekta/ })).toHaveCount(0);
  });
});

test.describe("visitors", () => {
  test("filter the list and open a project", async ({ page }) => {
    await page.goto(href("/projekti"));
    const names = page.getByRole("region", { name: "Lista projekata" }).getByRole("heading");

    await expect(names).toHaveText([
      COMPLETE_PROJECT.name,
      MINIMAL_PROJECT.name,
      FINISHED_PROJECT.name,
    ]);
    await page.getByRole("link", { name: "Završeni", exact: true }).click();
    await expect(names).toHaveText([FINISHED_PROJECT.name]);
    await page.getByRole("link", { name: "Aktivni", exact: true }).click();
    await expect(names).toHaveText([COMPLETE_PROJECT.name, MINIMAL_PROJECT.name]);
    await page.getByRole("link", { name: COMPLETE_PROJECT.name }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(COMPLETE_PROJECT.name);
  });

  test("copy a payment detail and look through the gallery", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize(PHONE);
    await page.goto(projectPath(COMPLETE_PROJECT));
    await page.getByRole("button", { name: "Kopiraj IBAN" }).click();
    await expect(page.getByRole("button", { name: "Kopirano" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("BA391290079401028494");

    const photo = page.getByRole("button", { name: "Otvori sliku 1: Gradilište" });

    await photo.click();
    await expect(page.getByRole("dialog")).toContainText("Slika 1 od 2");
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("dialog")).toContainText("Tlocrt divanhane");
    await page.keyboard.press("Escape");
    await expect(photo).toBeFocused();
  });

  test("share from the menu on a computer", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(projectPath(COMPLETE_PROJECT));
    await page.getByRole("button", { name: "Podijeli", exact: true }).click();
    const menu = page.getByRole("dialog", { name: "Podijeli stranicu" });
    const address = encodeURIComponent(page.url());

    await expect(menu.getByRole("link", { name: "WhatsApp" })).toHaveAttribute(
      "href",
      `https://wa.me/?text=${address}`,
    );
    await expect(menu.getByRole("link", { name: "Viber" })).toHaveAttribute(
      "href",
      `viber://forward?text=${address}`,
    );
    await expect(menu.getByRole("button", { name: "Facebook" })).toBeVisible();
    await menu.getByRole("button", { name: "Kopiraj link" }).click();
    await expect(menu.getByText("Link je kopiran")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
  });

  for (const colorScheme of ["light", "dark"] as const) {
    test(`read complete and minimal projects without JavaScript in ${colorScheme}`, async ({
      browser,
      baseURL,
    }) => {
      for (const viewport of [PHONE, { width: 1280, height: 900 }]) {
        const context = await browser.newContext({
          baseURL,
          viewport,
          colorScheme,
          javaScriptEnabled: false,
        });

        try {
          const page = await context.newPage();

          await page.goto(projectPath(COMPLETE_PROJECT));
          await expect(page.locator("main h2")).toHaveText([
            "Prikupljeno",
            "Kako mogu pomoći?",
            "O projektu",
            "Kako trošimo sredstva",
            "Faze projekta",
            "Novosti",
            "Galerija",
          ]);
          await expect(page.getByText("25% cilja")).toBeVisible();
          await expect(page.getByText("BA39 1290 0794 0102 8494")).toBeVisible();
          await expectNoHorizontalOverflow(page);

          await page.goto(projectPath(MINIMAL_PROJECT));
          await expect(page.locator("main h2")).toHaveText(["O projektu"]);

          await page.goto(projectPath(FINISHED_PROJECT));
          await expect(page.getByText("105% cilja")).toBeVisible();
          await expect(page.getByText("Cilj je dostignut")).toBeVisible();
        } finally {
          await context.close();
        }
      }
    });
  }

  test("see only selected projects on the homepage", async ({ page }) => {
    await page.goto(href("/"));
    await expect(
      page.getByRole("region", { name: "Projekti" }).getByRole("heading", { level: 3 }),
    ).toHaveText([COMPLETE_PROJECT.name]);

    await prisma.project.updateMany({ data: { showOnHome: false } });
    await page.reload();
    await expect(page.getByRole("heading", { name: "Važni datumi" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Projekti" })).toHaveCount(0);
  });

  test("reach all five links at every width", async ({ page }) => {
    await page.goto(href("/kontakt"));

    for (const width of [320, 360, 390, 820, 1024, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      const links = page
        .getByRole("navigation", {
          name: width < 1024 ? "Mobilna navigacija" : "Glavna navigacija",
        })
        .getByRole("link");

      await expect(links).toHaveText(["Početna", "Objave", "Projekti", "Pitanja", "Kontakt"]);
      for (const link of await links.all()) await expect(link).toBeInViewport({ ratio: 1 });
      await expectNoHorizontalOverflow(page);
    }
  });
});
