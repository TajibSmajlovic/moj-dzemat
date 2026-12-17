import { chromium, expect, type Browser } from "@playwright/test";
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
  Desktop: { width: 1440, height: 1000 },
};

type Example = { id: string; name: string; views: View[]; focus?: string };

const examples: Example[] = [
  {
    id: "layout--header",
    name: "Site header",
    views: [
      ["Mobile", "light"],
      ["Mobile", "dark"],
      ["Desktop", "light"],
      ["Desktop", "dark"],
    ],
  },
  {
    id: "public-post-card--with-image",
    name: "Post card",
    views: [
      ["Mobile", "light"],
      ["Desktop", "light"],
    ],
    focus: "#storybook-root article",
  },
  { id: "public-posts--article", name: "Post details", views: [["Mobile", "light"]] },
  { id: "public-questions--ask", name: "Question form", views: [["Mobile", "light"]] },
  { id: "public-questions--answers", name: "Q&A answers", views: [["Mobile", "light"]] },
  { id: "layout--auth", name: "Sign-in layout", views: [["Mobile", "light"]] },
  {
    id: "admin-posts--list",
    name: "Admin posts list",
    views: [
      ["Mobile", "light"],
      ["Desktop", "light"],
    ],
  },
  { id: "admin-posts--edit", name: "Post editor", views: [["Desktop", "light"]] },
  {
    id: "foundations--colors",
    name: "Theme colors",
    views: [
      ["Desktop", "light"],
      ["Desktop", "dark"],
    ],
  },
];

type Capture =
  { kind: "missing" } | { kind: "failed"; reason: string } | { kind: "image"; png: Buffer };

const indexSchema = z.object({ entries: z.record(z.string(), z.object({ type: z.string() })) });

const [basePath, candidatePath, reportPath = "test-results/visual-review.html"] =
  process.argv.slice(2);

if (!basePath || !candidatePath) {
  console.error("Usage: npm run review:storybook -- <base build> <candidate build> [report.html]");
  process.exit(1);
}

const [base, candidate] = await Promise.all([catalogue(basePath), catalogue(candidatePath)]);
const app = express();

app.use("/base/", express.static(base.folder));
app.use("/candidate/", express.static(candidate.folder));
const server = app.listen(0, "127.0.0.1");

try {
  await once(server, "listening");
  const address = server.address();

  if (!address || typeof address === "string") throw new Error("Storybook server has no port");
  const origin = `http://127.0.0.1:${address.port}`;
  const browser = await chromium.launch();

  try {
    const selected = examples.filter(({ id }) => base.stories.has(id) || candidate.stories.has(id));

    if (!selected.length) {
      throw new Error("Neither Storybook build contains a visual review example");
    }

    const stories: StoryReview[] = [];

    for (const example of selected) {
      const { id, name, views } = example;
      const findings = [];

      for (const view of views) {
        const before: Capture = base.stories.has(id)
          ? await capture({ browser, catalogueUrl: `${origin}/base/`, example, view })
          : { kind: "missing" };
        const after: Capture = candidate.stories.has(id)
          ? await capture({ browser, catalogueUrl: `${origin}/candidate/`, example, view })
          : { kind: "missing" };
        const finding = await compare({ before, after });

        if (finding) findings.push({ ...finding, view });
      }

      stories.push({ name, views, findings });
    }

    const { html, markdown, changed, incomplete } = visualReport(stories);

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

async function catalogue(folder: string) {
  const { entries } = indexSchema.parse(
    JSON.parse(await readFile(path.join(folder, "index.json"), "utf8")),
  );

  return {
    folder: path.resolve(folder),
    stories: new Set(Object.keys(entries).filter((id) => entries[id]?.type === "story")),
  };
}

async function capture({
  browser,
  catalogueUrl,
  example: { id, focus = "#storybook-root" },
  view,
}: {
  browser: Browser;
  catalogueUrl: string;
  example: Example;
  view: View;
}): Promise<Capture> {
  const [size, theme] = view;
  const page = await browser.newPage({
    viewport: viewports[size],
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

    url.search = new URLSearchParams({
      id,
      viewMode: "story",
      globals: `theme:${theme}`,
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
    const subject = page.locator(focus);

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
    const png = await page.screenshot({
      animations: "disabled",
      timeout: 5000,
      fullPage: true,
      clip,
    });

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

  if (sameSize && old.data.equals(current.data)) return;

  if (sameSize) {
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
  }

  return { kind: "Changed", figures };
}

function pixels(png: Buffer) {
  return sharp(png).toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
}
