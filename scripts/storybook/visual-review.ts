import { chromium, expect, type Browser } from "@playwright/test";
import express from "express";
import { once } from "node:events";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { z } from "zod";

const viewports = {
  Mobile: { width: 390, height: 844 },
  Desktop: { width: 1440, height: 1000 },
};
type View = [keyof typeof viewports, "light" | "dark"];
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
    views: [["Desktop", "light"]],
    focus: "#storybook-root article",
  },
  { id: "public-questions--ask", name: "Question form", views: [["Mobile", "light"]] },
  { id: "admin-posts--list", name: "Admin posts list", views: [["Desktop", "light"]] },
];

type Capture = { kind: "missing" } | { kind: "failed" } | { kind: "image"; png: Buffer };
type Figure = { label: "Before" | "After" | "Pixel diff"; png: Buffer };
type Finding = { figures: Figure[] } & (
  { kind: "Added" | "Removed" | "Changed" } | { kind: "Capture failed"; sides: string }
);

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
    if (!selected.length)
      throw new Error("Neither Storybook build contains a visual review example");
    const groups = [];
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
        if (finding) findings.push({ ...finding, view: view.join(", ") });
      }
      groups.push({ name, findings });
    }

    const affected = groups.filter(({ findings }) =>
      findings.some(({ kind }) => kind !== "Capture failed"),
    );
    const incomplete = groups.some(({ findings }) =>
      findings.some(({ kind }) => kind === "Capture failed"),
    );
    const summary = `${affected.length} of ${selected.length} examples changed.${incomplete ? " Some captures failed." : ""}`;
    const details = affected.map(({ name, findings }) => {
      const views = findings
        .filter(({ kind }) => kind !== "Capture failed")
        .map(({ kind, view }) => (kind === "Changed" ? view : `${kind.toLowerCase()} · ${view}`));
      return `- **${name}** · ${views.join(" / ")}`;
    });
    const sections = groups.map(({ name, findings }) =>
      findings.length
        ? `<section><h2>${name}</h2>${findings.map((finding) => panel(finding.view, finding)).join("")}</section>`
        : "",
    );

    await mkdir(path.dirname(reportPath), { recursive: true });
    await writeFile(reportPath, report(summary, sections.join("")));
    console.log(`${summary}\n${details.join("\n")}\nReport ${reportPath}`);
    if (process.env.GITHUB_OUTPUT) {
      const markdown = [summary, ...details].join("\n\n");
      await appendFile(
        process.env.GITHUB_OUTPUT,
        `changed=${affected.length > 0}\nfindings=${affected.length > 0 || incomplete}\nsummary<<VISUAL_REVIEW\n${markdown}\nVISUAL_REVIEW\n`,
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
  example: { id, focus },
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
    if (!response?.ok()) throw new Error("Storybook preview did not load");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-story-ready", id, { timeout: 10_000 });
    const dark = await html.evaluate((element) => element.classList.contains("dark"));
    if (dark !== (theme === "dark")) {
      throw new Error(`Storybook did not apply the ${theme} theme`);
    }
    const subject = page.locator(focus ?? "#storybook-root");
    await expect(subject).toBeVisible({ timeout: 5000 });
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
    await subject.evaluate(async (element) => {
      await Promise.all(
        [...element.querySelectorAll("img")].map(async (image) => {
          try {
            await image.decode();
          } catch {
            throw new Error(`Could not decode image ${image.currentSrc || image.src}`);
          }
        }),
      );
    });

    const screenshot = { animations: "disabled", timeout: 5000 } satisfies Parameters<
      typeof page.screenshot
    >[0];
    let png: Buffer;
    if (focus) {
      const clip = await subject.evaluate((element) => {
        // Leave room for outlines and shadows around the focused component.
        const margin = 32;
        const { left, right, top, bottom } = element.getBoundingClientRect();
        const { scrollLeft, scrollTop } = element.ownerDocument.documentElement;
        const x = Math.max(0, Math.floor(left + scrollLeft - margin));
        const y = Math.max(0, Math.floor(top + scrollTop - margin));
        return {
          x,
          y,
          width: Math.ceil(right + scrollLeft + margin) - x,
          height: Math.ceil(bottom + scrollTop + margin) - y,
        };
      });
      png = await page.screenshot({ ...screenshot, fullPage: true, clip });
    } else {
      png = await subject.screenshot(screenshot);
    }
    if (pageErrors.length)
      throw new AggregateError(pageErrors, "Storybook preview raised an error");
    return { kind: "image", png };
  } catch (error) {
    console.error(`Could not capture ${id} (${size}, ${theme}) from ${catalogueUrl}`, error);
    return { kind: "failed" };
  } finally {
    await page.close();
  }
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
    const sides = [before.kind === "failed" && "Before", after.kind === "failed" && "After"]
      .filter(Boolean)
      .join(" and ");
    return { kind: "Capture failed", sides, figures };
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

function panel(view: string, finding: Finding) {
  const heading = `<h3>${view} <span>${finding.kind}</span></h3>`;
  const diagnostic =
    finding.kind === "Capture failed"
      ? `<p>${finding.sides} could not be captured. See the capture log for details.</p>`
      : "";
  const figures = finding.figures.map(({ label, png }) => {
    const image = `<img alt="${label} screenshot" src="data:image/png;base64,${png.toString("base64")}">`;
    return label === "Pixel diff"
      ? `<details><summary>Pixel diff</summary>${image}</details>`
      : `<figure><figcaption>${label}</figcaption>${image}</figure>`;
  });
  return `${heading}${diagnostic}${figures.length ? `<div class="screenshots">${figures.join("")}</div>` : ""}`;
}

function report(summary: string, sections: string) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Moj Džemat · Visual review</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; color: #22312b; background: #faf8f3; font: 16px/1.55 system-ui, sans-serif; }
  main { max-width: 1580px; margin: auto; padding: clamp(16px, 4vw, 48px); }
  header { border-top: 4px solid #d19f47; padding-top: 16px; }
  h1, h2 { font-family: Georgia, serif; color: #1a7459; margin: 0; }
  h1 { font-size: clamp(1.7rem, 4vw, 2.65rem); }
  h3 { font-size: 1rem; margin: 24px 0 8px; }
  h3 span { margin-left: .5rem; background: #edf4ed; color: #175c45; border-radius: .35rem; padding: .2em .5em; font-size: .85em; }
  section { margin-top: 32px; padding-top: 20px; border-top: 1px solid #d9ded6; }
  .screenshots { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  figure { margin: 0; min-width: 0; }
  figure:only-child { grid-column: 1 / -1; }
  figcaption { font-weight: 600; margin-bottom: 6px; }
  img { display: block; max-width: 100%; height: auto; border: 1px solid #d9ded6; border-radius: .5rem; background: white; }
  details { grid-column: 1 / -1; }
  summary { color: #175c45; cursor: pointer; margin-bottom: 6px; }
  @media (max-width: 800px) { .screenshots { grid-template-columns: minmax(0, 1fr); } }
</style>
</head>
<body><main><header><h1>Moj Džemat · Visual review</h1><p>${summary}</p></header>${sections}</main></body>
</html>
`;
}
