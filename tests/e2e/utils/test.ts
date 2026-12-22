import { expect, test as base, type Page } from "@playwright/test";

/**
   The server sends buttons and fields before React listens to them, so a click
   or a chosen file right after loading can get lost. Here `goto` and `reload`
   finish once the page responds. Pass `waitUntil` to act sooner, for example to
   test a slow connection.
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    const goto = page.goto.bind(page);
    const reload = page.reload.bind(page);

    page.goto = async (url, options) => {
      const response = await goto(url, options);

      if (!options?.waitUntil) await expectInteractive(page);

      return response;
    };

    page.reload = async (options) => {
      const response = await reload(options);

      if (!options?.waitUntil) await expectInteractive(page);

      return response;
    };

    // Slows the browser down, so a test that acts too early fails every time.
    const slowdown = Number(process.env.E2E_CPU_SLOWDOWN ?? 1);

    if (slowdown > 1) {
      const session = await page.context().newCDPSession(page);

      await session.send("Emulation.setCPUThrottlingRate", { rate: slowdown });
    }

    await provide(page);
  },
});

/** Pages outside the app, such as the offline page and Storybook, never carry the attribute. */
export async function expectInteractive(page: Page) {
  await expect(
    page.locator('html[data-hydrated="false"]'),
    "The page loaded but never became interactive",
  ).toHaveCount(0, { timeout: 15_000 });
}
