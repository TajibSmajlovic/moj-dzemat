import { href } from "react-router";

import { expect, type Page } from "@playwright/test";

import { adminQaHref, qaQuestionHref } from "../../app/features/qa/qa-routes";
import { prisma } from "../../app/server/db.server";
import { SEEDED_QA_VISIBLE } from "./fixtures/seed-qa";
import { loginAsAdmin } from "./utils/admin";
import { openBeforeScripts } from "./utils/early-edit";
import { test } from "./utils/test";

const PUBLIC_SUBMISSION_PREFIX = "E2E javno pitanje kroz formu";
const ADMIN_ANSWER_PREFIX = "E2E pitanje za admin odgovor";
const DYNAMIC_QA_PREFIXES = [PUBLIC_SUBMISSION_PREFIX, ADMIN_ANSWER_PREFIX] as const;

test.describe("Q&A", () => {
  test.afterEach(async () => {
    await restoreSeedVisibility();
    await prisma.question.deleteMany({
      where: { OR: DYNAMIC_QA_PREFIXES.map((prefix) => ({ question: { startsWith: prefix } })) },
    });
  });

  test.afterAll(async () => {
    await prisma.$disconnect();
  });

  test("a second page of public answers has its own clean search and sharing URL", async ({
    page,
  }) => {
    await prisma.question.createMany({
      data: Array.from({ length: 11 }, (_, index) => ({
        question: `${ADMIN_ANSWER_PREFIX} ${index}?`,
        answer: `Odgovor ${index}.`,
        answeredAt: new Date(),
      })),
    });

    await page.goto(`${href("/vodic")}?page=2&utm_source=test`);
    const canonical = new URL("/vodic?page=2", page.url()).href;

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", canonical);
  });

  test("public visitor can submit a question and return to an empty form", async ({ page }) => {
    const question = `${PUBLIC_SUBMISSION_PREFIX} ${Date.now()}?`;

    await page.goto(href("/"));
    await page
      .getByRole("banner")
      .getByRole("navigation", { name: "Glavna navigacija" })
      .getByRole("link", { name: "Pitanja i odgovori" })
      .click();

    await expect(page).toHaveURL(exactPath(href("/vodic")));
    await page.getByLabel("Vaše pitanje").fill(question);
    await page.getByRole("button", { name: "Pošalji pitanje" }).click();

    await expect(page).toHaveURL(exactPath(href("/pitanja-i-odgovori/hvala")));
    await expect(page.getByRole("heading", { name: "Vaše pitanje je poslano." })).toBeVisible();

    await page.getByRole("link", { name: "Postavi još jedno pitanje" }).click();

    await expect(page).toHaveURL(`${href("/vodic")}#postavi-pitanje`);
    await expect(page.getByLabel("Vaše pitanje")).toHaveValue("");
  });

  test("admin can answer a freshly submitted question and publish it publicly", async ({
    page,
  }) => {
    const question = `${ADMIN_ANSWER_PREFIX} ${Date.now()}?`;
    const answer = "Ovo je E2E odgovor koji treba biti prikazan javno nakon čuvanja.";

    await submitPublicQuestion(page, question);
    await loginAsAdmin(page);

    await page.goto(href("/admin/pitanja"));

    const adminNav = page.getByRole("navigation", { name: "Admin sekcije" });

    await expect(
      adminNav.getByRole("link", { name: /Pitanja, neodgovorenih pitanja: \d+/ }),
    ).toBeVisible();

    const pendingRow = page.getByRole("row").filter({ hasText: question });

    await expect(pendingRow).toBeVisible();
    await pendingRow.getByRole("link", { name: "Odgovori" }).click();

    await expect(page.getByRole("heading", { name: "Odgovori na pitanje" })).toBeVisible();
    await page.getByRole("textbox", { name: "Odgovor" }).fill(answer);
    await page.getByRole("button", { name: "Sačuvaj odgovor" }).click();

    await expect(page).toHaveURL(exactPath(adminQaHref({ tab: "odgovorena" })));
    await expect(page.getByText("Odgovor je sačuvan i objavljen.")).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: question })).toBeVisible();

    await page.context().clearCookies();
    await page.goto(href("/vodic"));

    await openAccordionQuestion(page, question);
    await expect(page.getByText(answer)).toBeVisible();

    await page.goto(href("/"));
    await expect(page.locator("#qa-home-preview-heading")).toBeVisible();
    await expect(page.locator("summary").filter({ hasText: question })).toBeVisible();
  });

  test("an answer started before the page has loaded is saved whole", async ({ page }) => {
    const { id } = await prisma.question.create({
      data: { question: `${ADMIN_ANSWER_PREFIX} ${Date.now()}?` },
    });

    await loginAsAdmin(page);
    const loadScripts = await openBeforeScripts(page, href("/admin/pitanja/:id", { id }));
    const answer = page.getByRole("textbox", { name: "Odgovor" });

    await answer.fill("Prvi dio odgovora");
    await loadScripts();
    await answer.press("End");
    await answer.pressSequentially(" i nastavak.");
    await page.getByRole("button", { name: "Sačuvaj odgovor" }).click();
    await expect(page.getByText("Odgovor je sačuvan i objavljen.")).toBeVisible();

    expect(await prisma.question.findUniqueOrThrow({ where: { id } })).toMatchObject({
      answer: "Prvi dio odgovora i nastavak.",
    });
  });

  test("admin can hide and unhide an answered question", async ({ page }) => {
    const [seededQuestion] = SEEDED_QA_VISIBLE;
    const questionId = await questionIdByText(seededQuestion.question);

    await loginAsAdmin(page);
    await page.goto(adminQaHref({ tab: "odgovorena" }));

    const answeredRow = page.getByRole("row").filter({ hasText: seededQuestion.question });

    await expect(answeredRow).toBeVisible();
    await answeredRow.getByRole("button", { name: "Sakrij" }).click();

    await expect(page.getByText("Pitanje je sakriveno.")).toBeVisible();

    await page.context().clearCookies();
    await page.goto(href("/vodic"));
    await expect(page.locator("summary").filter({ hasText: seededQuestion.question })).toHaveCount(
      0,
    );

    const hiddenDetail = await page.goto(qaQuestionHref(questionId));

    expect(hiddenDetail?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Sadržaj nije pronađen" })).toBeVisible();

    await loginAsAdmin(page);
    await page.goto(adminQaHref({ tab: "odgovorena" }));

    const hiddenRow = page.getByRole("row").filter({ hasText: seededQuestion.question });

    await expect(hiddenRow).toBeVisible();
    await hiddenRow.getByRole("button", { name: "Prikaži" }).click();

    await expect(page.getByText("Pitanje je vraćeno na javnu listu.")).toBeVisible();

    await page.context().clearCookies();
    await page.goto(href("/vodic"));
    await expect(
      page.locator("summary").filter({ hasText: seededQuestion.question }),
    ).toBeVisible();
  });

  test("question detail exposes FAQPage JSON-LD", async ({ page }) => {
    const [seededQuestion] = SEEDED_QA_VISIBLE;
    const questionId = await questionIdByText(seededQuestion.question);

    await page.goto(qaQuestionHref(questionId));

    await expect(page.getByRole("heading", { name: seededQuestion.question })).toBeVisible();

    const jsonLdScripts = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();

    expect(jsonLdScripts.some((content) => content.includes('"@type":"FAQPage"'))).toBe(true);
  });
});

async function submitPublicQuestion(page: Page, question: string) {
  await page.goto(href("/vodic"));
  await page.getByLabel("Vaše pitanje").fill(question);
  await page.getByRole("button", { name: "Pošalji pitanje" }).click();

  await expect(page).toHaveURL(exactPath(href("/pitanja-i-odgovori/hvala")));
}

async function openAccordionQuestion(page: Page, question: string) {
  const button = page.locator("summary").filter({ hasText: question });

  await expect(button).toBeVisible();
  await button.click();
}

async function questionIdByText(questionText: string): Promise<string> {
  const question = await prisma.question.findFirst({
    where: { question: questionText },
    select: { id: true },
  });

  if (!question) {
    throw new Error(`Expected seeded question "${questionText}" to exist.`);
  }

  return question.id;
}

async function restoreSeedVisibility() {
  const [seededQuestion] = SEEDED_QA_VISIBLE;

  await prisma.question.updateMany({
    where: { question: seededQuestion.question },
    data: { isHidden: false },
  });
}

function exactPath(path: string): RegExp {
  return new RegExp(`${escapeRegExp(path)}$`);
}

function escapeRegExp(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}
