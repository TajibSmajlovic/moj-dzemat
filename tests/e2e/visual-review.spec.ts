import { expect, test, type TestInfo } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Small static catalogues exercise the real CLI without building Storybook twice.
function catalogue(folder: string, ids: string[], css = "") {
  mkdirSync(folder, { recursive: true });
  const entries = Object.fromEntries(ids.map((id) => [id, { type: "story" }]));

  writeFileSync(path.join(folder, "index.json"), JSON.stringify({ entries }));
  writeFileSync(
    path.join(folder, "iframe.html"),
    `<!doctype html><style>body { margin: 0 } ${css}</style>
    <div id="storybook-root"><article>Example</article></div>
    <script>
      const params = new URLSearchParams(location.search);
      const root = document.documentElement;
      root.classList.toggle("dark", params.get("globals") === "theme:dark");
      root.dataset.storyReady = params.get("id");
    </script>`,
  );
}

function review(info: TestInfo, expectedStatus = 0) {
  const report = info.outputPath("report.html");
  const output = info.outputPath("outputs");
  const result = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "scripts/storybook/visual-review.ts",
      info.outputPath("base"),
      info.outputPath("candidate"),
      report,
    ],
    { encoding: "utf8", env: { ...process.env, GITHUB_OUTPUT: output }, timeout: 25_000 },
  );

  expect(result.status, result.stderr).toBe(expectedStatus);

  return { report: pathToFileURL(report).href, outputs: readFileSync(output, "utf8") };
}

test("keeps an identical comparison out of the PR discussion", async ({ page }, info) => {
  catalogue(info.outputPath("base"), ["public-questions--ask"]);
  catalogue(info.outputPath("candidate"), ["public-questions--ask"]);
  const { report, outputs } = review(info);

  expect(outputs).toContain("changed=false");
  expect(outputs).toContain("findings=false");
  await page.goto(report);
  await expect(page.getByText(/1 view checked · All captures successful/)).toBeVisible();
});

test("shows a shadow outside the header and leaves the untouched desktop views clear", async ({
  page,
}, info) => {
  catalogue(info.outputPath("base"), ["layout--header"]);
  catalogue(
    info.outputPath("candidate"),
    ["layout--header"],
    "@media (max-width: 500px) { article { box-shadow: 0 18px red } }",
  );
  const { report, outputs } = review(info);

  expect(outputs).toContain("| Site header | Light, Dark | Unchanged |");
  await page.goto(report);
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "Mobile, light Changed",
    "Mobile, dark Changed",
  ]);
  await page.getByText("Pixel diff", { exact: true }).first().click();
  await expect(page.getByAltText("Pixel diff screenshot").first()).toBeVisible();
});

test("reports missing fonts as incomplete even when the fallback font looks identical", async ({
  page,
}, info) => {
  catalogue(info.outputPath("base"), ["public-questions--ask"]);
  catalogue(
    info.outputPath("candidate"),
    ["public-questions--ask"],
    '@font-face { font-family: Missing; src: url("./missing.woff2") } body { font-family: Missing, serif }',
  );
  const { report, outputs } = review(info, 1);

  expect(outputs).toContain("changed=false");
  expect(outputs).toContain("findings=true");
  expect(outputs).toContain("Incomplete review");
  expect(outputs).toContain("Question form");
  expect(outputs).toContain("Missing");
  await page.goto(report);
  await expect(page.getByText(/After.*Missing/)).toBeVisible();
});

test("keeps a valid change when another view fails", async ({ page }, info) => {
  catalogue(info.outputPath("base"), ["admin-posts--list"]);
  catalogue(
    info.outputPath("candidate"),
    ["admin-posts--list"],
    `@font-face { font-family: Missing; src: url("./missing.woff2") }
     @media (max-width: 500px) { body { font-family: Missing } }
     @media (min-width: 501px) { article { color: blue } }`,
  );
  const { report, outputs } = review(info, 1);

  expect(outputs).toContain("changed=true");
  expect(outputs).toContain("Incomplete review · 1 of 2 views failed");
  expect(outputs).toContain("| Admin posts list | Light (capture failed) | Light |");
  await page.goto(report);
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "Mobile, light Capture failed",
    "Desktop, light Changed",
  ]);
});

test("reports mobile-only post changes and distinguishes added and removed stories", async ({
  page,
}, info) => {
  const posts = ["admin-posts--list", "public-post-card--with-image"];

  catalogue(info.outputPath("base"), [...posts, "public-questions--ask"]);
  catalogue(
    info.outputPath("candidate"),
    [...posts, "layout--auth"],
    "@media (max-width: 500px) { article { color: red } }",
  );
  const { report, outputs } = review(info);

  expect(outputs).toContain("changed=true");
  expect(outputs).toContain("| Admin posts list | Light | Unchanged |");
  expect(outputs).toContain("| Post card | Light | Unchanged |");
  await page.goto(report);
  await expect(page.getByRole("heading", { name: "Mobile, light Added" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Mobile, light Removed" })).toBeVisible();
});
