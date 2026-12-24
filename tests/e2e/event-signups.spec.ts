import { expect, type Page } from "@playwright/test";

import { adminEventHref, postHref, signupHref } from "../../app/features/posts/post-routes";
import { addDaysToYmd, getTodayYmd } from "../../app/lib/date";
import { prisma } from "../../app/server/db.server";
import { honeypotToken } from "../../app/server/honeypot.server";
import { createEventSignup, createOpenEvent, createPost, createPostEvent } from "../factories";
import { loginAsAdmin } from "./utils/admin";
import { enlargeText, expectNoHorizontalOverflow } from "./utils/layout";
import { expectInteractive, test } from "./utils/test";

const SLUG = "e2e-dolazim";
const TITLE = "E2E zajednički iftar";

const PHONE = { width: 320, height: 640 };

/** What a page opened twenty minutes ago would send. The server signs it with the same settings. */
function expiredHoneypot() {
  process.loadEnvFile();
  const now = Date.now();
  const realNow = Date.now;

  try {
    Date.now = () => now - 20 * 60_000;

    return honeypotToken();
  } finally {
    Date.now = realNow;
  }
}

const IN_FIVE_DAYS = addDaysToYmd(getTodayYmd(), 5);

function createEvent(rules: { capacity?: number; namesPublic?: boolean } = {}) {
  return createOpenEvent({ post: { title: TITLE, slug: SLUG }, days: [IN_FIVE_DAYS], ...rules });
}

const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });

test.describe("signing up for an event", () => {
  test.afterEach(async () => {
    await prisma.post.deleteMany({ where: { slug: SLUG } });
  });

  test("an editor turns sign-ups on, a visitor comes, and the full name waits for approval", async ({
    page,
    browser,
  }) => {
    const post = await createPost({ title: TITLE, slug: SLUG, type: "dogadjaj" });

    await createPostEvent({ postId: post.id, day: IN_FIVE_DAYS });
    await loginAsAdmin(page);
    await page.goto(adminEventHref(post.id));
    await page.getByRole("link", { name: "Uključi prijave" }).click();
    const settings = page.getByRole("dialog", { name: "Uključi prijave" });

    await expect(settings.getByLabel("Prijave traju do")).toHaveValue(
      addDaysToYmd(getTodayYmd(), 4),
    );
    await settings.getByRole("checkbox", { name: "Javni spisak imena" }).check();
    await settings.getByRole("button", { name: "Uključi prijave" }).click();
    await expect(settings).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Podijeli link" })).toBeVisible();

    const visitor = await browser.newPage({ viewport: PHONE, javaScriptEnabled: false });

    try {
      await visitor.goto(postHref(SLUG));
      await visitor.getByRole("link", { name: "Dolazim", exact: true }).click();
      await visitor.getByLabel("Ime i prezime").fill("Džemila Hodžić");
      await visitor.getByLabel("Koliko vas dolazi?").fill("4");
      await expect(visitor.getByRole("radio", { name: "Puno ime" })).toBeHidden();
      await visitor.getByRole("checkbox", { name: "Stavite me na javni spisak" }).check();
      await expect(visitor.getByRole("radio", { name: "Samo inicijali" })).toBeChecked();
      await visitor.getByRole("radio", { name: "Puno ime" }).check();
      await visitor.getByRole("button", { name: "Prijavi dolazak" }).click();
      await expect(heading(visitor, "Prijavljeni ste")).toBeVisible();
      await expect(visitor.getByText("Džemila Hodžić, 4 osobe")).toBeVisible();
      await expectNoHorizontalOverflow(visitor);
      // The answer shows the sign-up by itself, so only a new visit proves it is remembered.
      await visitor.goto(visitor.url());
      await expect(heading(visitor, "Prijavljeni ste")).toBeVisible();

      await page.setViewportSize(PHONE);
      await page.goto(postHref(SLUG));
      await page.getByRole("link", { name: /^Ko dolazi/ }).click();
      const attendees = page.getByRole("region", { name: "Ko dolazi" });

      await expect(attendees.getByRole("heading")).toBeInViewport();
      await expect(attendees.getByRole("listitem")).toHaveText(["Dž. H. + 3"]);
      await expect(page.getByText("Džemila")).toHaveCount(0);

      await page.goto(adminEventHref(post.id));
      await enlargeText(page);
      await expectNoHorizontalOverflow(page);
      await page.getByRole("button", { name: /^Odobri.*Džemila Hodžić$/ }).click();
      await expect(page.getByText("Na spisku: Džemila Hodžić")).toBeVisible();
      await expect(page.getByRole("heading", { name: "Imena koja čekaju" })).toHaveCount(0);

      await page.goto(signupHref(post.id));
      await expect(attendees.getByRole("listitem")).toHaveText(["Džemila Hodžić + 3"]);
    } finally {
      await visitor.close();
    }
  });

  test("a visitor corrects a mistake, continues on another device and cancels", async ({
    browser,
  }) => {
    const post = await createEvent({ capacity: 3, namesPublic: true });
    const page = await browser.newPage({ viewport: PHONE });
    const computer = await browser.newPage();

    try {
      await page.goto(signupHref(post.id));
      await expectInteractive(page);
      // The options repeat the typed name, so a long one could widen the page.
      await page.getByLabel("Ime i prezime").fill("Džemila Hadžiomerović-Izmišljenović");
      await page.getByRole("checkbox", { name: "Stavite me na javni spisak" }).check();
      await expect(page.getByRole("radio", { name: "Puno ime" })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await enlargeText(page);
      await expectNoHorizontalOverflow(page);
      await page.getByLabel("Ime i prezime").fill("Amar Hodžić");
      await page.getByRole("button", { name: "Jedna osoba više" }).click();
      await expect(page.getByLabel("Koliko vas dolazi?")).toHaveValue("2");
      await page.getByLabel("Koliko vas dolazi?").fill("9");
      await page.getByRole("button", { name: "Prijavi dolazak" }).click();
      await expect(page.getByText(/Broj može biti najviše 3\./)).toBeVisible();
      await expect(page.getByLabel("Ime i prezime")).toHaveValue("Amar Hodžić");
      await page.getByLabel("Koliko vas dolazi?").fill("3");
      await page.getByRole("button", { name: "Prijavi dolazak" }).click();
      await expect(heading(page, "Prijavljeni ste")).toBeFocused();
      await expect(page.getByText("Mjesta su popunjena.")).toBeVisible();

      const link = await page
        .getByRole("link", { name: /^Pošalji sebi link/ })
        .getAttribute("href");

      await computer.goto(link!);
      await expect(computer).toHaveURL(signupHref(post.id));
      await expectInteractive(computer);
      await computer.getByRole("link", { name: /^Otkaži/ }).click();
      await computer.getByRole("button", { name: "Otkaži prijavu" }).click();
      await expect(heading(computer, "Prijava je otkazana")).toBeFocused();

      await page.getByRole("link", { name: /^Izmijeni/ }).click();
      await expect(heading(page, "Prijava nije pronađena")).toBeVisible();
      await page.getByRole("link", { name: "Nazad na prijavu" }).click();
      await expect(heading(page, "Prijavite dolazak")).toBeVisible();
    } finally {
      await Promise.all([page.close(), computer.close()]);
    }
  });

  test("a page left open for too long shows why nothing was sent", async ({ page }) => {
    const post = await createEvent();

    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(signupHref(post.id));
    await page.getByLabel("Ime i prezime").fill("Amar Hodžić");

    for (const [name, value] of Object.entries(expiredHoneypot())) {
      await page
        .locator(`input[name="${name}"]`)
        .evaluate((input: HTMLInputElement, old) => (input.value = old), value);
    }

    await page.getByRole("button", { name: "Prijavi dolazak" }).click();
    await expect(page.getByText(/^Stranica je dugo bila otvorena/)).toBeInViewport({ ratio: 1 });
    await expect(page.getByLabel("Ime i prezime")).toHaveValue("Amar Hodžić");
    await page.getByRole("button", { name: "Prijavi dolazak" }).click();
    await expect(heading(page, "Prijavljeni ste")).toBeVisible();
  });

  test("an editor closes sign-ups, takes a name off the list and deletes a sign-up", async ({
    page,
  }) => {
    const post = await createEvent({ namesPublic: true });

    await createEventSignup({
      postId: post.id,
      name: "Amar Hodžić",
      nameDisplay: "full",
      nameApprovedAt: new Date(),
    });
    await loginAsAdmin(page);
    await page.goto(adminEventHref(post.id));
    await page.getByRole("button", { name: "Više radnji za prijave" }).click();
    await page.getByRole("menuitem", { name: "Zatvori prijave" }).click();
    await expect(page.getByText("Prijave su zatvorene", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Podijeli link" })).toHaveCount(0);

    await page.getByRole("link", { name: "Amar Hodžić" }).click();
    const editor = page.getByRole("dialog", { name: "Uredi prijavu" });

    await editor.getByRole("button", { name: "Skloni sa spiska" }).click();
    await expect(editor.getByText("Nije na spisku.")).toBeVisible();
    await editor.getByRole("button", { name: "Obriši" }).click();
    await page
      .getByRole("alertdialog", { name: "Obrisati prijavu?" })
      .getByRole("button", { name: "Obriši prijavu" })
      .click();
    await expect(editor).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Prijavljeni" })).toHaveCount(0);
  });

  test("an older form keeps unsaved text and does not undo what someone else changed", async ({
    page,
  }) => {
    const post = await createEvent({ namesPublic: true });
    const { id } = await createEventSignup({
      postId: post.id,
      name: "Ahmed Hodzic",
      people: 2,
      nameDisplay: "full",
    });
    const editor = page.getByRole("dialog", { name: "Uredi prijavu" });
    const openEditor = () => page.getByRole("link", { name: "Ahmed Hodzic" }).click();

    await loginAsAdmin(page);
    await page.goto(adminEventHref(post.id));
    await openEditor();
    await editor.getByLabel("Ime i prezime").fill("Ahmed Hodžić");
    await editor.getByRole("button", { name: "Odobri puno ime" }).click();
    await expect(editor.getByText("Piše „Ahmed Hodzic“.")).toBeVisible();
    await expect(editor.getByLabel("Ime i prezime")).toHaveValue("Ahmed Hodžić");

    await prisma.eventSignup.update({ where: { id }, data: { people: 5 } });
    await editor.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(editor.getByRole("alert")).toContainText("Prijava se u međuvremenu promijenila");
    await expect(editor.getByLabel("Ime i prezime")).toHaveValue("Ahmed Hodžić");
    await expect(prisma.eventSignup.findUnique({ where: { id } })).resolves.toMatchObject({
      name: "Ahmed Hodzic",
      people: 5,
    });

    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Odbaci izmjene" }).click();
    await expect(editor).toHaveCount(0);
    await openEditor();
    await expect(editor.getByLabel("Broj osoba")).toHaveValue("5");
    await editor.getByLabel("Ime i prezime").fill("Ahmed Hodžić");
    await editor.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(editor).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Ahmed Hodžić" })).toBeVisible();
  });

  test("an editor adds someone who called and prints a readable list in the dark theme", async ({
    page,
  }) => {
    const post = await createEvent({ capacity: 3 });

    await createEventSignup({ postId: post.id, name: "Amar Hodžić", people: 3 });
    await page.emulateMedia({ colorScheme: "dark" });
    await loginAsAdmin(page);
    await page.goto(adminEventHref(post.id));
    await page.getByRole("link", { name: "Dodaj prijavu" }).click();

    const editor = page.getByRole("dialog", { name: "Dodaj prijavu" });

    await editor.getByLabel("Ime i prezime").fill("Dedo Mustafa");
    await editor.getByLabel("Broj osoba").fill("2");
    await editor.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(page.getByText("Ukupno: 5 osoba, a mjesta je 3.")).toBeVisible();
    await expect(editor).toHaveCount(0);

    await page.emulateMedia({ media: "print", colorScheme: "dark" });
    const rows = page.getByRole("table").getByRole("row");

    await expect(rows).toHaveText([/Ime i prezime/, /Amar Hodžić/, /Dedo Mustafa/]);
    await expect(page.getByRole("link", { name: "Dodaj prijavu" })).toBeHidden();
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(rows.last()).toHaveCSS("color", "rgb(21, 40, 34)");
  });
});
