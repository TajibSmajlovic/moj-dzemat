import { expect, type Page } from "@playwright/test";

export async function expectNoHorizontalOverflow(page: Page) {
  // The root box excludes both scrollbar gutters, even when only one has a scrollbar.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const root = document.documentElement;

        return root.scrollWidth - root.offsetWidth;
      }),
    )
    .toBe(0);
}
