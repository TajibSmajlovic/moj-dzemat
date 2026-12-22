import type { Page } from "@playwright/test";

import { expectInteractive } from "./test";

/**
   Opens a page and holds its scripts back, as a slow connection does. Call
   the returned function to let them load and wait until the page responds.
 */
export async function openBeforeScripts(page: Page, url: string) {
  let releaseScripts!: () => void;
  const scriptsReady = new Promise<void>((resolve) => {
    releaseScripts = resolve;
  });

  await page.route("**/*.js", async (route) => {
    await scriptsReady;
    await route.continue();
  });
  await page.goto(url, { waitUntil: "commit" });

  return async () => {
    releaseScripts();
    await expectInteractive(page);
  };
}
