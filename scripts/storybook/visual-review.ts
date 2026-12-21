import { chromium, expect, type Browser, type Locator, type Page } from "@playwright/test";
import express from "express";
import { once } from "node:events";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { z } from "zod";

import {
  visualReport,
  type Figure,
  type Finding,
  type StoryReview,
  type View,
} from "./visual-report";

const viewports = {
  Mobile: { width: 390, height: 844 },
  Tablet: { width: 820, height: 1180 },
  Desktop: { width: 1440, height: 1000 },
};

const openLightbox = "public-posts--open-lightbox";
const tabletStories = new Set([
  "layout--header",
  "public-posts--featured-carousel",
  openLightbox,
  "admin-posts--list",
  "admin-posts--create",
  "admin-posts--create-sergija",
  "admin-posts--publication-feedback",
  "admin-posts--edit",
  "admin-posts--validation",
  "admin-community--contact",
]);

function storyViews(id: string): View[] {
  const views: View[] = [["Mobile", "light"]];

  // The bottom navigation is available only on small screens.
  if (id === "layout--mobile-header") return views;
  if (id === "layout--header") views.push(["Mobile", "dark"]);

  if (tabletStories.has(id)) views.push(["Tablet", "light"]);

  views.push(["Desktop", "light"]);
  if (id === "layout--header" || id === "foundations--colors") views.push(["Desktop", "dark"]);

  return views;
}

type Capture =
  { kind: "missing" } | { kind: "failed"; reason: string } | { kind: "image"; png: Buffer };

const indexSchema = z.object({
  entries: z.record(
    z.string(),
    z.object({ type: z.string(), title: z.string().trim().min(1), name: z.string().trim().min(1) }),
  ),
});

const [basePath, candidatePath, reportPath = "test-results/visual-review.html"] =
  process.argv.slice(2);

if (!basePath || !candidatePath) {
  console.error("Usage: npm run review:storybook -- <base build> <candidate build> [report.html]");
  process.exit(1);
}

const [base, candidate] = await Promise.all([catalogue(basePath), catalogue(candidatePath)]);
const stories = new Map([...base, ...candidate]);

if (!stories.size) throw new Error("Neither Storybook build contains stories");
const app = express();

app.use("/base/", express.static(path.resolve(basePath)));
app.use("/candidate/", express.static(path.resolve(candidatePath)));
const server = app.listen(0, "127.0.0.1");

try {
  await once(server, "listening");
  const address = server.address();

  if (!address || typeof address === "string") throw new Error("Storybook server has no port");
  const origin = `http://127.0.0.1:${address.port}`;
  const browser = await chromium.launch({ channel: process.env.STORYBOOK_BROWSER_CHANNEL });

  try {
    const reviews = await reviewStories(browser, origin);
    const { html, markdown, changed, incomplete } = visualReport(reviews);

    await mkdir(path.dirname(reportPath), { recursive: true });
    await writeFile(reportPath, html);
    console.log(`${markdown}\n\nReport ${reportPath}`);

    if (process.env.GITHUB_OUTPUT) {
      await appendFile(
        process.env.GITHUB_OUTPUT,
        `changed=${changed}\nfindings=${changed || incomplete}\nsummary<<VISUAL_REVIEW\n${markdown}\nVISUAL_REVIEW\n`,
      );
    }

    if (incomplete) process.exitCode = 1;
  } finally {
    await browser.close();
  }
} finally {
  server.close();
}

async function reviewStories(browser: Browser, origin: string) {
  const entries = [...stories];
  const reviews: StoryReview[] = [];

  // Limit the browser to two pairs of isolated pages at a time.
  for (let i = 0; i < entries.length; i += 2) {
    const batch = entries.slice(i, i + 2).map((entry) => review(entry));

    reviews.push(...(await Promise.all(batch)));

    if (reviews.length % 20 === 0) {
      console.log(`Compared ${reviews.length} of ${entries.length} stories`);
    }
  }

  return reviews;

  async function review([id, name]: [string, string]): Promise<StoryReview> {
    const views = storyViews(id);
    const findings = [];

    for (const view of views) {
      let finding = await compareView(id, view);

      // Chrome can rasterize the same edge differently. Confirm with fresh pages, without a pixel tolerance.
      if (finding?.kind === "Changed") {
        finding = await compareView(id, view);
        if (!finding) console.log(`Identical on recapture: ${id} (${view.join(", ")})`);
      }

      if (finding) findings.push({ ...finding, view });
    }

    return { name, views, findings };
  }

  async function compareView(id: string, view: View) {
    const [before, after] = await Promise.all([
      capture({ browser, catalogueUrl: `${origin}/base/`, stories: base, id, view }),
      capture({ browser, catalogueUrl: `${origin}/candidate/`, stories: candidate, id, view }),
    ]);

    return compare({ before, after });
  }
}

async function catalogue(folder: string) {
  const { entries } = indexSchema.parse(
    JSON.parse(await readFile(path.join(folder, "index.json"), "utf8")),
  );

  const stories = new Map<string, string>();

  for (const [id, entry] of Object.entries(entries)) {
    if (entry.type === "story") {
      stories.set(id, `${entry.title.replaceAll("/", " / ")} / ${entry.name}`);
    }
  }

  return stories;
}

async function capture({
  browser,
  catalogueUrl,
  stories,
  id,
  view,
}: {
  browser: Browser;
  catalogueUrl: string;
  stories: ReadonlyMap<string, string>;
  id: string;
  view: View;
}): Promise<Capture> {
  if (!stories.has(id)) return { kind: "missing" };
  const [size, theme] = view;
  const page = await browser.newPage({
    viewport:
      size === "Tablet" && id === "admin-posts--list"
        ? { width: 912, height: 1024 }
        : viewports[size],
    deviceScaleFactor: 1,
    colorScheme: theme,
    reducedMotion: "reduce",
    locale: "bs-BA",
    timezoneId: "Europe/Sarajevo",
    serviceWorkers: "block",
  });
  const pageErrors: Error[] = [];

  page.on("pageerror", (error) => {
    pageErrors.push(error);
  });
  const origin = new URL(catalogueUrl).origin;
  let reason = "Storybook preview did not load";

  try {
    await page.route("**/*", (route) =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
    );
    const url = new URL("iframe.html", catalogueUrl);

    // Theme Control clicks the toggle before capture. Start in the opposite theme.
    const initialTheme =
      id === "layout--theme-control" ? (theme === "light" ? "dark" : "light") : theme;

    url.search = new URLSearchParams({
      id,
      viewMode: "story",
      globals: `theme:${initialTheme}`,
    }).toString();
    const response = await page.goto(url.href);

    if (!response?.ok()) throw new Error(reason);
    reason = "Story did not finish rendering";
    const html = page.locator("html");

    await expect(html).toHaveAttribute("data-story-ready", id, { timeout: 10_000 });
    const dark = await html.evaluate((element) => element.classList.contains("dark"));

    if (dark !== (theme === "dark")) {
      return { kind: "failed", reason: `Storybook did not apply the ${theme} theme` };
    }

    reason = "Story is not visible";
    const subject = captureSubject(page, id);

    await expect(subject).toBeVisible({ timeout: 5000 });
    reason = "Images did not finish loading";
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
    const failedImage = await subject.evaluate(async (element) => {
      for (const image of element.querySelectorAll("img")) {
        try {
          await image.decode();
        } catch {
          return new URL(image.currentSrc || image.src, element.ownerDocument.baseURI).pathname;
        }
      }
    });

    if (failedImage !== undefined) {
      return {
        kind: "failed",
        reason: `Could not decode image ${assetName(path.basename(failedImage))}`,
      };
    }

    // A failed web font also settles fonts.ready and leaves the fallback visible.
    reason = "Fonts did not finish loading";
    const fonts = await html.evaluate(async (element) => {
      const loaded = await element.ownerDocument.fonts.ready;

      return [...loaded].filter((font) => font.status === "error").map((font) => font.family);
    });

    if (fonts.length) {
      return {
        kind: "failed",
        reason: `Could not load font ${[...new Set(fonts.map((name) => assetName(name)))].join(", ")}`,
      };
    }

    reason = "Could not take a screenshot";
    const png = await screenshot(page, subject, id, size);

    if (pageErrors.length) {
      throw new AggregateError(pageErrors, "Storybook preview raised an error");
    }

    return { kind: "image", png };
  } catch (error) {
    console.error(`Could not capture ${id} (${size}, ${theme}) from ${catalogueUrl}`, error);

    return { kind: "failed", reason: pageErrors.length ? "Browser error in the story" : reason };
  } finally {
    await page.close();
  }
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

  // The fixed bottom bar is outside the header's bounding box.
  const includeBottomBar =
    size !== "Desktop" &&
    [
      "layout--header",
      "layout--active-navigation",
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

// Asset names appear in HTML, Markdown and the Actions output file.
function assetName(name: string) {
  return (
    name
      .replaceAll(/[^a-zA-Z0-9._ -]/g, "")
      .trim()
      .slice(0, 100) || "unknown"
  );
}

async function compare({
  before,
  after,
}: {
  before: Capture;
  after: Capture;
}): Promise<Finding | undefined> {
  const figures: Figure[] = [];

  if (before.kind === "image") figures.push({ label: "Before", png: before.png });
  if (after.kind === "image") figures.push({ label: "After", png: after.png });

  if (before.kind === "failed" || after.kind === "failed") {
    const reasons = [];

    if (before.kind === "failed") reasons.push(`Before · ${before.reason}`);
    if (after.kind === "failed") reasons.push(`After · ${after.reason}`);

    return { kind: "Capture failed", reasons, figures };
  }

  if (before.kind === "missing") {
    return after.kind === "image" ? { kind: "Added", figures } : undefined;
  }

  if (after.kind === "missing") return { kind: "Removed", figures };

  const [old, current] = await Promise.all([pixels(before.png), pixels(after.png)]);
  const { width, height } = current.info;
  const sameSize = old.info.width === width && old.info.height === height;

  if (!sameSize) {
    return {
      kind: "Changed",
      figures,
      sizes: { before: [old.info.width, old.info.height], after: [width, height] },
    };
  }

  if (old.data.equals(current.data)) return;
  const diff = Buffer.from(current.data);

  for (let i = 0; i < diff.length; i += 4) {
    if (old.data.readUInt32BE(i) === current.data.readUInt32BE(i)) {
      diff[i + 3] = 64;
    } else {
      diff.writeUInt32BE(0xe3_1b_65_ff, i);
    }
  }

  figures.push({
    label: "Pixel diff",
    png: await sharp(diff, { raw: { width, height, channels: 4 } })
      .png()
      .toBuffer(),
  });

  return { kind: "Changed", figures };
}

function pixels(png: Buffer) {
  return sharp(png).toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
}
