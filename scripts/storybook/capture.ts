import { expect, type Browser, type Locator, type Page } from "@playwright/test";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { Channel } from "storybook/internal/channels";
import { SET_CURRENT_STORY } from "storybook/internal/core-events";

import type { View } from "./visual-report";

declare global {
  var __STORYBOOK_ADDONS_CHANNEL__: Channel;
}

const viewports = {
  Mobile: { width: 390, height: 844 },
  Tablet: { width: 820, height: 1180 },
  Desktop: { width: 1440, height: 1000 },
};

export const openLightbox = "public-posts--open-lightbox";
export type Capture =
  { kind: "missing" } | { kind: "failed"; reason: string } | { kind: "image"; png: Buffer };

type Catalogue = { browser: Browser; url: string; stories: ReadonlyMap<string, string> };
export type Camera = ReturnType<typeof createCamera>;

/**
 * Takes screenshots of one catalogue, one at a time. Loading Storybook takes far longer than
 * showing a story, so the page stays open while the next story needs the same settings.
 */
export function createCamera({ browser, url, stories }: Catalogue) {
  let open: { page: Page; settings: ReturnType<typeof pageSettings> } | undefined;
  let pageErrors: Error[] = [];

  return { capture, close };

  async function capture(id: string, view: View): Promise<Capture> {
    if (!stories.has(id)) return { kind: "missing" };
    pageErrors = [];

    try {
      const page = await showStory(id, view);
      const result = await captureStory(page, id, view);

      if (result.kind === "image" && pageErrors.length) {
        throw new AggregateError(pageErrors, "Storybook preview raised an error");
      }

      return result;
    } catch (error) {
      console.error(`Could not capture ${id} (${view.join(", ")}) from ${url}`, error);
      await close();

      if (pageErrors.length) return { kind: "failed", reason: "Browser error in the story" };

      return { kind: "failed", reason: error instanceof Error ? error.message : String(error) };
    }
  }

  async function showStory(id: string, view: View): Promise<Page> {
    const settings = pageSettings(id, view);

    if (open && isDeepStrictEqual(open.settings, settings)) {
      const { page } = open;

      await step("Storybook did not switch stories", () => switchStory(page, id));

      return page;
    }

    await close();
    const page = await browser.newPage({ ...pageOptions, ...settings.options });

    open = { page, settings };
    page.on("pageerror", (error) => {
      pageErrors.push(error);
    });
    await step("Storybook preview did not load", () => loadStory(page, url, id, settings.theme));

    return page;
  }

  async function close() {
    await open?.page.close();
    open = undefined;
  }
}

const pageOptions = {
  deviceScaleFactor: 1,
  reducedMotion: "reduce",
  locale: "bs-BA",
  timezoneId: "Europe/Sarajevo",
  serviceWorkers: "block",
} as const;

function pageSettings(id: string, [size, theme]: View) {
  const oppositeTheme = theme === "light" ? "dark" : "light";

  return {
    options: {
      viewport:
        size === "Tablet" && id === "admin-posts--list"
          ? { width: 912, height: 1024 }
          : viewports[size],
      colorScheme: theme,
    },
    // Theme Control clicks the toggle before capture. Start in the opposite theme.
    theme: id === "layout--theme-control" ? oppositeTheme : theme,
  };
}

/** Names the step that threw, so the report explains more than a Playwright timeout. */
async function step<T>(failure: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw new Error(failure, { cause: error });
  }
}

async function loadStory(page: Page, catalogueUrl: string, id: string, theme: View[1]) {
  const { origin } = new URL(catalogueUrl);

  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
  const url = new URL("iframe.html", catalogueUrl);

  url.search = new URLSearchParams({
    id,
    viewMode: "story",
    globals: `theme:${theme}`,
  }).toString();
  const response = await page.goto(url.href);

  if (!response?.ok()) throw new Error(`${url.href} answered ${response?.status()}`);
}

/** Does what choosing a story in the Storybook sidebar does. */
async function switchStory(page: Page, storyId: string) {
  await page.locator("html").evaluate(
    (html, [event, storyId]) => {
      delete html.dataset.storyReady;
      globalThis.__STORYBOOK_ADDONS_CHANNEL__.emit(event, { storyId, viewMode: "story" });
    },
    [SET_CURRENT_STORY, storyId] as const,
  );
}

async function captureStory(page: Page, id: string, view: View): Promise<Capture> {
  const [size, theme] = view;
  const html = page.locator("html");
  const subject = captureSubject(page, id);

  const dark = await step("Story did not finish rendering", async () => {
    await expect(html).toHaveAttribute("data-story-ready", id, { timeout: 10_000 });

    return html.evaluate((element) => element.classList.contains("dark"));
  });

  if (dark !== (theme === "dark")) {
    return { kind: "failed", reason: `Storybook did not apply the ${theme} theme` };
  }

  await step("Story is not visible", () => expect(subject).toBeVisible({ timeout: 5000 }));
  const image = await step("Images did not finish loading", () => findBrokenImage(subject));

  if (image !== undefined) {
    return { kind: "failed", reason: `Could not decode image ${assetName(path.basename(image))}` };
  }

  const fonts = await step("Fonts did not finish loading", () => findBrokenFonts(html));

  if (fonts.length) {
    return { kind: "failed", reason: `Could not load font ${fonts.join(", ")}` };
  }

  const png = await step("Could not take a screenshot", () => screenshot(page, subject, id, size));

  return { kind: "image", png };
}

/** Loads lazy images too, then returns the path of the first one that cannot be decoded. */
async function findBrokenImage(subject: Locator): Promise<string | undefined> {
  await subject.waitForFunction(
    (element) => {
      const images = [...element.querySelectorAll("img")];

      for (const image of images) {
        if (image.loading === "lazy") image.loading = "eager";
      }

      return images.every((image) => image.complete);
    },
    undefined,
    { timeout: 10_000 },
  );

  return subject.evaluate(async (element) => {
    for (const image of element.querySelectorAll("img")) {
      try {
        await image.decode();
      } catch {
        return new URL(image.currentSrc || image.src, element.ownerDocument.baseURI).pathname;
      }
    }
  });
}

// A failed web font also settles fonts.ready and leaves the fallback visible.
async function findBrokenFonts(html: Locator): Promise<string[]> {
  const families = await html.evaluate(async (element) => {
    const loaded = await element.ownerDocument.fonts.ready;

    return [...loaded].filter((font) => font.status === "error").map((font) => font.family);
  });

  return [...new Set(families.map((name) => assetName(name)))];
}

function captureSubject(page: Page, id: string) {
  if (id === openLightbox) return page.getByRole("dialog");
  if (id === "public-post-card--with-image") return page.locator("#storybook-root article");

  return page.locator("#storybook-root");
}

async function screenshot(page: Page, subject: Locator, id: string, size: View[0]) {
  const options = { animations: "disabled", timeout: 5000 } as const;

  // The gallery lives in a fixed portal above the article.
  if (id === openLightbox) return page.screenshot(options);

  await placeStickyElements(page);

  // The fixed bottom bar is outside the header's bounding box.
  const includeBottomBar =
    size !== "Desktop" &&
    [
      "layout--header",
      "layout--header-with-projects",
      "layout--mobile-header",
      "layout--page",
    ].includes(id);

  if (includeBottomBar) return page.screenshot({ ...options, fullPage: true });

  const clip = await subject.evaluate((element) => {
    // Shadows and outlines extend beyond the element's bounding box.
    const margin = 32;
    const { left, right, top, bottom } = element.getBoundingClientRect();
    const x = Math.max(0, Math.floor(left + scrollX - margin));
    const y = Math.max(0, Math.floor(top + scrollY - margin));

    return {
      x,
      y,
      width: Math.ceil(right + scrollX + margin) - x,
      height: Math.ceil(bottom + scrollY + margin) - y,
    };
  });

  return page.screenshot({ ...options, fullPage: true, clip });
}

/** A capture taller than the viewport would show a sticky bar floating over the middle of the page. */
async function placeStickyElements(page: Page) {
  await page.locator("body").evaluate((body) => {
    const view = body.ownerDocument.defaultView;

    for (const element of body.querySelectorAll<HTMLElement>("*")) {
      if (view?.getComputedStyle(element).position !== "sticky") continue;
      element.style.position = "relative";
      element.style.inset = "auto";
    }
  });
}

// Asset names appear in HTML, Markdown and the Actions output file.
function assetName(name: string) {
  return (
    name
      .replaceAll(/[^a-zA-Z0-9._ -]/g, "")
      .trim()
      .slice(0, 100) || "unknown"
  );
}
