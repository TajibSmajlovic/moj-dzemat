import { expect, type Page } from "@playwright/test";

/** Twice the usual size, as someone with weak eyesight sets it. */
export async function enlargeText(page: Page) {
  await page.locator("html").evaluate((element) => (element.style.fontSize = "200%"));
}

/**
   Buttons animate their size, so a page that ends up too wide still fits for a moment.
   Measuring only once nothing moves makes the result the same on every computer.
 */
export async function expectNoHorizontalOverflow(page: Page) {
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

        // The root box excludes both scrollbar gutters, even when only one has a scrollbar.
        return root.scrollWidth - root.offsetWidth;
      }),
    )
    .toBe(0);
}
