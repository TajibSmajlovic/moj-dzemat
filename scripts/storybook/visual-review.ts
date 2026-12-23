import { chromium, type Browser } from "@playwright/test";
import express from "express";
import { once } from "node:events";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

import { capture, openLightbox } from "./capture";
import { compare } from "./compare";
import { visualReport, type StoryReview, type View } from "./visual-report";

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
  const browser = await chromium.launch({
    channel: process.env.STORYBOOK_BROWSER_CHANNEL,
    // After a click, Chrome repaints only the part that changed, and the edges of that part vary by run.
    args: ["--disable-partial-raster"],
  });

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
      const finding = await confirmedFinding(id, view);

      if (finding) findings.push({ ...finding, view });
    }

    return { name, views, findings };
  }

  async function confirmedFinding(id: string, view: View) {
    const finding = await compareView(id, view);

    if (finding?.kind !== "Changed") return finding;

    // Chrome can rasterize the same edge differently. Confirm with fresh pages, without a pixel tolerance.
    const confirmed = await compareView(id, view);

    if (!confirmed) console.log(`Identical on recapture: ${id} (${view.join(", ")})`);

    return confirmed;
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
