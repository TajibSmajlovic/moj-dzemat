import { href } from "react-router";

import { expect, type Page } from "@playwright/test";

import { adminProjectHref, adminProjectQrHref } from "../../app/features/projects/project-routes";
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
import { fillPostForm } from "./utils/post-form";
import { test } from "./utils/test";

const PHONE = { width: 390, height: 844 };
const projectPath = ({ slug }: { slug: string }) => href("/projekti/:slug", { slug });

async function projectId({ slug }: { slug: string }) {
  const { id } = await prisma.project.findUniqueOrThrow({ where: { slug }, select: { id: true } });

  return id;
}

async function savedPhaseNames(id: string) {
  const phases = await prisma.projectPhase.findMany({
    where: { projectId: id },
    orderBy: { position: "asc" },
  });

  return phases.map(({ name }) => name);
}

const editorRow = (page: Page, name: string) => page.getByRole("article", { name });

test.beforeEach(resetProjects);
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
    await expect(page.getByRole("region", { name: "Prije objave" })).toContainText("Kratak opis");

    await page.getByRole("button", { name: "Sačuvaj i objavi" }).click();
    await expect(page.getByText("Kratak opis je obavezan za objavljivanje.")).toBeVisible();
    await page.getByLabel("Naziv projekta").press("End");
    await page.getByLabel("Naziv projekta").pressSequentially(".");
    await page.getByLabel("Naziv projekta").press("Backspace");
    await expect(page.getByText("Kratak opis je obavezan za objavljivanje.")).toBeVisible();

    await page.getByRole("button", { name: "Sačuvaj nacrt" }).click();
    await expect(page.getByText("Kratak opis je obavezan za objavljivanje.")).toBeHidden();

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
    const id = await projectId(COMPLETE_PROJECT);

    await page.goto(href("/admin/projekti/:id/faze", { id }));
    const names = page.getByRole("list", { name: "Faze projekta" }).getByRole("heading");

    await page.getByRole("button", { name: "Promijeni redoslijed" }).click();
    await expect(names).toHaveText(["Projekat i dozvole", "Temelji", "Priključak na vodu", "Krov"]);
    await page.getByRole("button", { name: 'Pomjeri "Temelji" dolje' }).click();
    const moved = ["Projekat i dozvole", "Priključak na vodu", "Temelji", "Krov"];

    await expect(names).toHaveText(moved);
    await expect.poll(() => savedPhaseNames(id)).toEqual(moved);

    await page.goto(projectPath(COMPLETE_PROJECT));
    const progress = page.getByRole("region", { name: "Dokle smo stigli" });
    const shown = progress.getByRole("heading", { level: 3 });

    await expect(progress).toContainText("Završeno 1 od 4");
    await expect(shown).toHaveText(["Priključak na vodu", "Temelji"]);
  });

  test("move phases quickly and with the keyboard", async ({ page }) => {
    const id = await projectId(COMPLETE_PROJECT);
    const names = page.getByRole("list", { name: "Faze projekta" }).getByRole("heading");
    const waterUp = page.getByRole("button", { name: 'Pomjeri "Priključak na vodu" gore' });

    let sent = 0;
    let answered = 0;

    await page.goto(href("/admin/projekti/:id/faze", { id }));
    // The first save takes longer to arrive than a second one sent right after it.
    await page.route("**/faze.data*", async (route, request) => {
      if (request.method() !== "POST") return route.continue();

      sent += 1;
      if (sent === 1) await page.waitForTimeout(600);
      const response = await route.fetch();

      answered += 1;

      // The page may have given up on this request already.
      return route.fulfill({ response }).catch(() => undefined);
    });
    await page.getByRole("button", { name: "Promijeni redoslijed" }).click();
    await page.getByRole("button", { name: 'Pomjeri "Krov" gore' }).click();
    await expect.poll(() => sent).toBe(1);
    await waterUp.press("Enter");

    const first = ["Projekat i dozvole", "Temelji", "Priključak na vodu", "Krov"];

    await expect(names).toHaveText(first);
    await expect.poll(() => answered).toBe(2);
    expect(await savedPhaseNames(id)).toEqual(first);
    await expect(names).toHaveText(first);
    await expect(waterUp).toBeFocused();

    const second = ["Priključak na vodu", "Projekat i dozvole", "Temelji", "Krov"];

    await waterUp.press("Enter");
    await waterUp.press("Enter");
    await expect(names).toHaveText(second);
    await expect(waterUp).toBeFocused();
    await expect.poll(() => savedPhaseNames(id)).toEqual(second);
  });

  test("keep unsaved text while the status and the visibility change", async ({ page }) => {
    await page.goto(href("/admin/projekti/:id", { id: await projectId(COMPLETE_PROJECT) }));
    const summary = page.getByLabel("Kratak opis");

    await summary.fill("Opis koji još nije sačuvan.");
    await page.getByRole("button", { name: /^Status radova/ }).click();
    await page.getByRole("menuitemradio", { name: /Privremeno obustavljen/ }).click();
    await expect(page.getByText("Status radova: Privremeno obustavljen.")).toBeVisible();
    await expect(summary).toHaveValue("Opis koji još nije sačuvan.");

    await page.getByRole("button", { name: "Sakrij", exact: true }).click();
    await page.getByRole("button", { name: "Sakrij projekat" }).click();
    await expect(page.getByRole("button", { name: "Ponovo objavi" })).toBeVisible();
    await expect(summary).toHaveValue("Opis koji još nije sačuvan.");

    // Saving starts a fresh form, so nothing is left to warn about.
    await page.getByRole("button", { name: "Sačuvaj izmjene" }).click();
    await expect(page.getByText("Izmjene su sačuvane.")).toBeVisible();
    await page.getByRole("link", { name: "Faze", exact: true }).click();
    await expect(page.getByRole("button", { name: "Promijeni redoslijed" })).toBeVisible();
  });

  test("keep a photo description while choosing the cover", async ({ page }) => {
    await page.goto(
      href("/admin/projekti/:id/fotografije", { id: await projectId(COMPLETE_PROJECT) }),
    );
    await page.getByRole("link", { name: "Uredi fotografiju: Gradilište" }).click();
    const description = page.getByLabel("Opis slike");

    await description.fill("Gradilište u jesen");
    await page.getByRole("button", { name: "Postavi kao naslovnu" }).click();
    await expect(page.getByText("Ovo je naslovna fotografija.")).toBeVisible();
    await expect(description).toHaveValue("Gradilište u jesen");

    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Nastavi uređivati" }).click();
    await page.getByRole("button", { name: "Sačuvaj opis" }).click();
    await expect(page.getByText("Opis je sačuvan.")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page.getByRole("region", { name: "Fotografije projekta" }).getByRole("listitem").first(),
    ).toHaveText("NaslovnaGradilište u jesen");
  });

  test("see the whole project list on the narrowest phone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(href("/admin/projekti"));
    await expect(editorRow(page, COMPLETE_PROJECT.name)).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test("finish a phase after a question", async ({ page }) => {
    await page.goto(href("/admin/projekti/:id/faze", { id: await projectId(COMPLETE_PROJECT) }));
    await page.getByRole("button", { name: 'Završi fazu "Temelji"' }).click();
    await page.getByRole("button", { name: "Završi fazu", exact: true }).click();
    await expect(page.getByText("Faza je završena.")).toBeVisible();
    await expect(page.getByRole("button", { name: 'Završi fazu "Temelji"' })).toHaveCount(0);
  });

  test("save a phase from its form", async ({ page }) => {
    await page.goto(href("/admin/projekti/:id/faze", { id: await projectId(COMPLETE_PROJECT) }));
    await page.getByRole("link", { name: 'Uredi "Krov"' }).click();
    await expect(page.getByLabel("Planirani završetak")).toHaveValue("2028-03-01");
    await page.getByLabel("Status", { exact: true }).selectOption("completed");
    await page.getByRole("button", { name: "Sačuvaj izmjene" }).click();
    await expect(page.getByText("Faza je sačuvana.")).toBeVisible();
  });

  test("keep showing a phase while its dialog closes", async ({ page }) => {
    await page.goto(href("/admin/projekti/:id/faze", { id: await projectId(COMPLETE_PROJECT) }));
    await page.addStyleTag({
      content: '[role="dialog"][data-state="closed"] { animation-play-state: paused !important; }',
    });
    await page.getByRole("link", { name: 'Uredi "Krov"' }).click();
    await page.getByRole("dialog", { name: "Uredi fazu" }).press("Escape");

    const closing = page.locator('[role="dialog"][data-state="closed"]');

    await expect(closing.getByRole("heading", { name: "Uredi fazu" })).toBeVisible();
    await expect(closing.getByLabel("Naziv faze")).toHaveValue("Krov");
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

  test("the search field stays in place when project news results change", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(href("/admin/projekti/:id/novosti", { id: await projectId(COMPLETE_PROJECT) }));
    await page.getByRole("link", { name: "Poveži postojeću" }).click();
    const search = page.getByRole("searchbox", { name: "Naslov objave" });
    const top = () => search.evaluate((input) => input.getBoundingClientRect().top);

    await expect(page.getByText("Najnovije objave")).toBeVisible();
    await search.click();
    const initial = await top();

    await search.fill("nema-ovakve-objave");
    await expect(page.getByText("Nema drugih objava s tim naslovom.")).toBeVisible();
    await expect(search).toBeFocused();
    expect(await top()).toBe(initial);
  });

  test("publish a post into the project news", async ({ page }) => {
    await page.goto(href("/admin/projekti"));
    await editorRow(page, COMPLETE_PROJECT.name)
      .getByRole("link", { name: "Dodaj novost" })
      .click();
    await expect(page.getByLabel("Projekat (nije obavezno)")).toHaveValue(
      await projectId(COMPLETE_PROJECT),
    );
    await fillPostForm(page, {
      title: "E2E divanhana novost iz editora",
      body: "Zidovi su gotovi.",
      publish: true,
    });
    await page.getByRole("button", { name: "Objavi", exact: true }).click();

    const projectLink = page.getByRole("link", { name: /Dio projekta/ });

    await expect(projectLink).toContainText(COMPLETE_PROJECT.name);
    await projectLink.click();
    await expect(
      page.getByRole("region", { name: "Novosti" }).getByRole("heading", { level: 3 }).first(),
    ).toHaveText("E2E divanhana novost iz editora");
  });

  test("end collecting and keep the total public", async ({ page }) => {
    const id = await projectId(COMPLETE_PROJECT);

    await page.goto(href("/admin/projekti/:id/prikupljanje", { id }));
    await page.getByRole("button", { name: /^Status prikupljanja/ }).click();
    await page.getByRole("menuitemradio", { name: /^Završeno/ }).click();
    await page.getByRole("button", { name: "Završi prikupljanje" }).click();
    await expect(page.getByText("Status prikupljanja je sačuvan.")).toBeVisible();

    await page.goto(projectPath(COMPLETE_PROJECT));
    await expect(page.getByText("12.500 KM")).toBeVisible();
    await expect(page.getByText("Prikupljanje je završeno.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Kako mogu pomoći?" })).toHaveCount(0);
  });

  test("choose a new person who takes donations without losing typed text", async ({ page }) => {
    const id = await projectId(COMPLETE_PROJECT);

    await page.goto(href("/admin/projekti/:id/prikupljanje", { id }));
    const personal = page.getByRole("region", { name: "Lična donacija" });

    await personal.getByRole("button", { name: "Uredi: Lična donacija" }).click();
    await expect(personal.getByRole("radio", { name: /^E2E blagajnik/ })).toBeChecked();
    await personal.getByLabel("Uputa (nije obavezno)").fill("Svake subote prije podne.");

    await personal.getByRole("button", { name: "Novi kontakt" }).click();
    const panel = page.getByRole("dialog");

    await panel.getByLabel("Ko je to").fill("E2E domar");
    await panel.getByLabel("Ime i prezime (nije obavezno)").fill("Druga Osoba");
    await panel.getByLabel("Telefon").fill("+387 61 000 007");
    await panel.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(panel).toBeHidden();
    await expect(personal.getByRole("radio", { name: /^E2E domar/ })).toBeChecked();
    await expect(personal.getByText("Druga Osoba, +387 61 000 007")).toBeVisible();

    await page.getByRole("button", { name: "Sačuvaj način uplate" }).click();
    await expect(page.getByText("Način uplate je sačuvan.")).toBeVisible();

    await page.getByRole("link", { name: "Javna stranica" }).click();
    const help = page.getByRole("region", { name: "Kako mogu pomoći?" });

    await help.getByText("Lična donacija").click();
    await expect(help.getByRole("link", { name: "+387 61 000 007" })).toBeVisible();
    await expect(help.getByText("Svake subote prije podne.")).toBeVisible();
  });

  test("hide a project without hiding its posts", async ({ page }) => {
    await page.goto(href("/admin/projekti"));
    await editorRow(page, COMPLETE_PROJECT.name)
      .getByRole("button", { name: /^Više radnji/ })
      .click();
    await page.getByRole("menuitem", { name: "Sakrij" }).click();
    await page.getByRole("button", { name: "Sakrij projekat" }).click();
    await expect(page.getByText("Projekat je sakriven.")).toBeVisible();

    const response = await page.goto(projectPath(COMPLETE_PROJECT));

    expect(response?.status()).toBe(404);
    expect(await response?.text()).not.toContain(COMPLETE_PROJECT.name);
    await page.goto(href("/objave/:slug", { slug: "e2e-divanhana-planovi" }));
    await expect(page.getByRole("heading", { name: "E2E prvi planovi divanhane" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Dio projekta/ })).toHaveCount(0);
  });

  test("delete a project and return to the list", async ({ page }) => {
    await page.goto(adminProjectHref(await projectId(MINIMAL_PROJECT)));
    await page.getByRole("button", { name: "Obriši projekat" }).click();
    await page
      .getByRole("alertdialog", { name: "Obrisati projekat?" })
      .getByRole("button", { name: "Obriši projekat" })
      .click();

    await expect(page.getByText("Projekat je obrisan.")).toBeVisible();
    await expect(page).toHaveURL(href("/admin/projekti"));
    await expect(editorRow(page, COMPLETE_PROJECT.name)).toBeVisible();
    await expect(editorRow(page, MINIMAL_PROJECT.name)).toHaveCount(0);
  });

  test("print the QR poster across a large sheet", async ({ page }) => {
    await page.goto(adminProjectQrHref(await projectId(COMPLETE_PROJECT)));
    await page.emulateMedia({ media: "print" });
    // An A3 sheet on its side is as wide as a screen that shows the admin menu beside the page.
    await page.setViewportSize({ width: 1512, height: 1000 });

    const poster = await page.getByRole("region", { name: "Plakat s QR kodom" }).boundingBox();

    expect(poster?.width).toBeGreaterThan(700);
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
    await expect(page.getByRole("button", { name: "Kopiraj IBAN" })).toHaveCount(0);
    await page.getByText("Uplata iz inostranstva").click();
    await page.getByRole("button", { name: "Kopiraj IBAN" }).click();
    await expect(page.getByRole("button", { name: "Kopirano" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("BA391290079401028494");

    const cover = page.getByRole("button", { name: "Crtež buduće divanhane Sve fotografije (3)" });

    await cover.click();
    await expect(page.getByRole("dialog")).toContainText("Slika 1 od 3");
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("dialog")).toContainText("Gradilište");
    await page.keyboard.press("Escape");
    await expect(cover).toBeFocused();

    const photo = page.getByRole("button", { name: "Otvori sliku 2: Gradilište" });

    await photo.click();
    await expect(page.getByRole("dialog")).toContainText("Slika 2 od 3");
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

  test("read complete and minimal projects without JavaScript", async ({ browser, baseURL }) => {
    for (const viewport of [PHONE, { width: 1280, height: 900 }]) {
      const context = await browser.newContext({
        baseURL,
        viewport,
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
          "Dokle smo stigli",
          "Novosti",
          "Galerija",
        ]);
        await expect(page.getByText("25% cilja")).toBeVisible();
        await page.getByText("Uplata iz inostranstva").click();
        await expect(page.getByText("BA39 1290 0794 0102 8494")).toBeVisible();
        await page.getByText("Sve faze (4)").click();
        await expect(page.getByRole("heading", { name: "Krov" })).toBeVisible();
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

  test("reach all five links at every width", { tag: "@dzemat-config" }, async ({ page }) => {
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
