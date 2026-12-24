import { expect, type Page } from "@playwright/test";

/**
   Buttons animate their size, so a page that ends up too wide still fits for a moment.
   Linux also keeps room for scrollbars beside the page, while macOS and phones do not.
   Measuring once nothing moves, and without that room, gives every computer the same result.
 */
export async function expectNoHorizontalOverflow(page: Page) {
  await page.locator("html").evaluate((element) => (element.style.scrollbarWidth = "none"));
  await expect
    .poll(() =>
      page.evaluate(() => {
        const moving = document
          .getAnimations()
          .some(
            ({ playState, effect }) =>
              playState === "running" && effect?.getTiming().iterations !== Infinity,
          );

        if (moving) return "still moving";

        const root = document.documentElement;

        return root.scrollWidth - root.offsetWidth;
      }),
    )
    .toBe(0);
}
