import { expect } from "@playwright/test";

import { adminNewPostHref, postHref } from "#app/features/posts/post-routes";

import { ADMIN_EMAIL, ADMIN_PASSWORD } from "../fixtures/admin-credentials";
import { FICTIONAL_OBITUARY_LINES, renderPoster } from "../utils/poster";
import { test } from "../utils/test";
import { PWA_TEST_POSTS } from "./fixtures";

const OCR_PATH = "/admin/ocr/";

test.beforeEach(async ({ context }, testInfo) => {
  // The reader's files count against the static-file limit. A key per test
  // keeps them from using up the allowance of the specs that run next.
  await context.setExtraHTTPHeaders({
    "x-forwarded-for": `pwa-test-${testInfo.testId}-retry-${String(testInfo.retry)}`,
  });
});

// The reader compiles WebAssembly, which only the admin policy allows.
test.describe("photo reading under the production policy", () => {
  test("public pages keep the strict policy and request no reading files", async ({ page }) => {
    const readingRequests: string[] = [];

    page.on("request", (request) => {
      if (new URL(request.url()).pathname.startsWith(OCR_PATH)) readingRequests.push(request.url());
    });

    const home = await page.goto("/");

    expect(home?.headers()["content-security-policy"]).not.toContain("wasm-unsafe-eval");
    await page.goto(postHref(PWA_TEST_POSTS[0].slug));
    expect(readingRequests).toEqual([]);
  });

  test("an editor reads an obituary photo on the admin page", async ({ page }) => {
    test.setTimeout(90_000);

    const policyErrors: string[] = [];

    page.on("console", (message) => {
      if (/content security policy|webassembly/i.test(message.text())) {
        policyErrors.push(message.text());
      }
    });

    await page.goto("/prijava");
    await page.getByLabel("E-mail").fill(ADMIN_EMAIL);
    await page.getByLabel("Lozinka").fill(ADMIN_PASSWORD);
    // The login form refuses submissions faster than a person could type.
    await page.waitForTimeout(600);
    await page.getByRole("button", { name: "Prijavi se" }).click();
    await expect(page).toHaveURL(/\/admin\/objave$/);

    const form = await page.goto(adminNewPostHref({ type: "smrtovnica" }));

    expect(form?.headers()["content-security-policy"]).toContain("'wasm-unsafe-eval'");

    await page.locator('input[type="file"][name="images"]').setInputFiles({
      name: "smrtovnica.jpg",
      mimeType: "image/jpeg",
      buffer: await renderPoster(page, FICTIONAL_OBITUARY_LINES),
    });

    await expect(page.getByRole("textbox", { name: "Naslov" })).toHaveValue(
      "Rahmetli Bećirević (Salih) hadži Adem",
      { timeout: 60_000 },
    );
    expect(policyErrors).toEqual([]);
  });
});
