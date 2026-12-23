import { expect } from "@playwright/test";

import { test } from "../utils/test";

test("ten first-time visitors behind one address all get a working homepage", async ({
  browser,
}, testInfo) => {
  for (let visitor = 1; visitor <= 10; visitor += 1) {
    const context = await browser.newContext({
      extraHTTPHeaders: { "x-forwarded-for": `shared-address-retry-${String(testInfo.retry)}` },
    });
    const refused: string[] = [];

    context.on("response", (response) => {
      if (response.status() === 429) refused.push(new URL(response.url()).pathname);
    });

    const page = await context.newPage();

    await page.goto("/");
    await expect(
      page.locator('html[data-hydrated="true"]'),
      `Visitor ${String(visitor)} got a page that never became interactive`,
    ).toBeAttached();
    expect(refused, `Requests refused for visitor ${String(visitor)}`).toEqual([]);
    await context.close();
  }
});
