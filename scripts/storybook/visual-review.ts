import { chromium, type Browser } from "@playwright/test";
import express from "express";
import { once } from "node:events";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

import { createCamera, openLightbox, type Camera } from "./capture";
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
  const shots = [...stories].flatMap(([id]) => storyViews(id).map((view) => ({ id, view })));
  const findings = new Map<(typeof shots)[number], StoryReview["findings"][number]>();

  // A page stays open between stories with the same view, so take those one after another.
  const queue = [...shots]
    .sort((one, other) => String(one.view).localeCompare(String(other.view)))
    .entries();

  // Limit the browser to three pairs of open pages at a time.
  await Promise.all(Array.from({ length: 3 }, takeShots));

  return [...stories].map(([id, name]): StoryReview => {
    const own = shots.filter((shot) => shot.id === id);

    return {
      name,
      views: own.map(({ view }) => view),
      findings: own.map((shot) => findings.get(shot)).filter((finding) => finding !== undefined),
    };
  });

  async function takeShots() {
    const cameras = openCameras();

    for (const [i, shot] of queue) {
      const finding = await confirmedFinding(cameras, shot.id, shot.view);

      if (finding) findings.set(shot, { ...finding, view: shot.view });
      if ((i + 1) % 50 === 0) console.log(`Compared ${i + 1} of ${shots.length} views`);
    }

    await closeCameras(cameras);
  }

  async function confirmedFinding(cameras: Cameras, id: string, view: View) {
    if (!(await compareView(cameras, id, view))) return;

    // An earlier story can affect an open page, and Chrome can rasterize the same edge
    // differently. Only fresh pages decide, without a pixel tolerance.
    const fresh = openCameras();
    const confirmed = await compareView(fresh, id, view);

    await closeCameras(fresh);
    if (!confirmed) console.log(`Identical on recapture: ${id} (${view.join(", ")})`);

    return confirmed;
  }

  function openCameras() {
    return {
      before: createCamera({ browser, url: `${origin}/base/`, stories: base }),
      after: createCamera({ browser, url: `${origin}/candidate/`, stories: candidate }),
    };
  }
}

type Cameras = { before: Camera; after: Camera };

async function compareView({ before, after }: Cameras, id: string, view: View) {
  const [old, current] = await Promise.all([before.capture(id, view), after.capture(id, view)]);

  return compare({ before: old, after: current });
}

async function closeCameras({ before, after }: Cameras) {
  await Promise.all([before.close(), after.close()]);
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
