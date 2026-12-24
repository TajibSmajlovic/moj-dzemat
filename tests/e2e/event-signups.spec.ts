import { expect, type Page } from "@playwright/test";

import { adminEventHref, postHref, signupHref } from "../../app/features/posts/post-routes";
import { addDaysToYmd, getTodayYmd } from "../../app/lib/date";
import { prisma } from "../../app/server/db.server";
import { createEventSignup, createOpenEvent, createPost, createPostEvent } from "../factories";
import { loginAsAdmin } from "./utils/admin";
import { expectNoHorizontalOverflow } from "./utils/layout";
import { expectInteractive, test } from "./utils/test";

const POST = { title: "E2E zajednički iftar", slug: "e2e-dolazim" };
const IN_FIVE_DAYS = addDaysToYmd(getTodayYmd(), 5);

const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });

test.describe("signing up for an event", () => {
  test.afterEach(async () => {
    await prisma.post.deleteMany({ where: { slug: POST.slug } });
  });

  test("an editor turns sign-ups on, a visitor without JavaScript comes, and the full name waits for approval", async ({
    page,
    browser,
  }) => {
    const post = await createPost({ ...POST, type: "dogadjaj" });

    await createPostEvent({ postId: post.id, day: IN_FIVE_DAYS });
    await loginAsAdmin(page);
    await page.goto(adminEventHref(post.id));
    await page.getByRole("link", { name: "Uključi prijave" }).click();
    const settings = page.getByRole("dialog", { name: "Uključi prijave" });

    await settings.getByRole("checkbox", { name: "Javni spisak imena" }).check();
    await settings.getByRole("button", { name: "Uključi prijave" }).click();
    await expect(settings).toHaveCount(0);

    const visitor = await browser.newPage({ javaScriptEnabled: false });

    try {
      await visitor.goto(postHref(POST.slug));
      await visitor.getByRole("link", { name: "Dolazim", exact: true }).click();
      await visitor.getByLabel("Ime i prezime").fill("Džemila Hodžić");
      await visitor.getByLabel("Koliko vas dolazi?").fill("4");
      await visitor.getByRole("checkbox", { name: "Stavite me na javni spisak" }).check();
      await visitor.getByRole("radio", { name: "Puno ime" }).check();
      await visitor.getByRole("button", { name: "Prijavi dolazak" }).click();
      await expect(heading(visitor, "Prijavljeni ste")).toBeVisible();
    } finally {
      await visitor.close();
    }

    const attendees = page.getByRole("region", { name: "Ko dolazi" }).getByRole("listitem");

    await page.goto(signupHref(post.id));
    await expect(attendees).toHaveText(["Dž. H. + 3"]);

    await page.goto(adminEventHref(post.id));
    await page.getByRole("button", { name: /^Odobri.*Džemila Hodžić$/ }).click();
    await expect(page.getByText("Na spisku: Džemila Hodžić")).toBeVisible();

    await page.goto(signupHref(post.id));
    await expect(attendees).toHaveText(["Džemila Hodžić + 3"]);
  });

  test("a visitor signs up on a phone, continues on a computer and cancels", async ({
    browser,
  }) => {
    const post = await createOpenEvent({ post: POST, days: [IN_FIVE_DAYS], namesPublic: true });
    const phone = await browser.newPage({ viewport: { width: 320, height: 640 } });
    const computer = await browser.newPage();

    try {
      await phone.goto(signupHref(post.id));
      await expectInteractive(phone);
      // The options repeat the typed name, so a long one could widen the page.
      await phone.getByLabel("Ime i prezime").fill("Džemila Hadžiomerović-Izmišljenović");
      await phone.getByRole("checkbox", { name: "Stavite me na javni spisak" }).check();
      await phone.locator("html").evaluate((element) => (element.style.fontSize = "200%"));
      await expectNoHorizontalOverflow(phone);
      await phone.getByRole("button", { name: "Prijavi dolazak" }).click();
      await expect(heading(phone, "Prijavljeni ste")).toBeFocused();

      const link = await phone
        .getByRole("link", { name: /^Pošalji sebi link/ })
        .getAttribute("href");

      await computer.goto(link!);
      await expect(computer).toHaveURL(signupHref(post.id));
      await expectInteractive(computer);
      await computer.getByRole("link", { name: /^Otkaži/ }).click();
      await computer.getByRole("button", { name: "Otkaži prijavu" }).click();
      await expect(heading(computer, "Prijava je otkazana")).toBeFocused();

      await phone.reload();
      await expect(heading(phone, "Prijavite dolazak")).toBeVisible();
    } finally {
      await Promise.all([phone.close(), computer.close()]);
    }
  });

  test("an editor corrects a name, adds someone who called and prints the list in the dark theme", async ({
    page,
  }) => {
    const post = await createOpenEvent({
      post: POST,
      days: [IN_FIVE_DAYS],
      capacity: 3,
      namesPublic: true,
    });

    await createEventSignup({
      postId: post.id,
      name: "Ahmed Hodzic",
      people: 3,
      nameDisplay: "full",
    });
    await page.emulateMedia({ colorScheme: "dark" });
    await loginAsAdmin(page);
    await page.goto(adminEventHref(post.id));

    await page.getByRole("link", { name: "Ahmed Hodzic" }).click();
    const correction = page.getByRole("dialog", { name: "Uredi prijavu" });

    await correction.getByLabel("Ime i prezime").fill("Ahmed Hodžić");
    await correction.getByRole("button", { name: "Odobri puno ime" }).click();
    // The approval loads the sign-up again, which must not undo the typed name.
    await expect(correction.getByText("Piše „Ahmed Hodzic“.")).toBeVisible();
    await expect(correction.getByLabel("Ime i prezime")).toHaveValue("Ahmed Hodžić");
    await correction.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(correction).toHaveCount(0);

    await page.getByRole("link", { name: "Dodaj prijavu" }).click();
    const addition = page.getByRole("dialog", { name: "Dodaj prijavu" });

    await addition.getByLabel("Ime i prezime").fill("Dedo Mustafa");
    await addition.getByLabel("Broj osoba").fill("2");
    await addition.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(page.getByText("Ukupno: 5 osoba, a mjesta je 3.")).toBeVisible();
    await expect(addition).toHaveCount(0);

    await page.emulateMedia({ media: "print", colorScheme: "dark" });
    const rows = page.getByRole("table").getByRole("row");

    await expect(rows).toHaveText([/Ime i prezime/, /Ahmed Hodžić/, /Dedo Mustafa/]);
    await expect(page.getByRole("link", { name: "Dodaj prijavu" })).toBeHidden();
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(rows.last()).toHaveCSS("color", "rgb(21, 40, 34)");
  });
});
