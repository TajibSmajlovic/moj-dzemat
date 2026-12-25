import { expect, test, type TestInfo } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Small static catalogues exercise the real CLI without building Storybook twice.
function catalogue(folder: string, ids: string[], css = "", portal = "") {
  mkdirSync(folder, { recursive: true });
  const entries = Object.fromEntries(
    ids.map((id) => [id, { type: "story", title: "Examples", name: id }]),
  );

  entries["help--docs"] = { type: "docs", title: "Help", name: "Docs" };

  writeFileSync(path.join(folder, "index.json"), JSON.stringify({ entries }));
  writeFileSync(
    path.join(folder, "iframe.html"),
    `<!doctype html><style>body { margin: 0 } ${css}</style>
    <div id="storybook-root"><article>Example</article></div>
    ${portal}
    <script>
      const params = new URLSearchParams(location.search);
      const root = document.documentElement;
      let shown = 0;
      function show(id) {
        shown++;
        root.dataset.shown = shown;
        Promise.all(document.getAnimations().map(({ finished }) => finished)).then(() => {
          root.dataset.storyReady = id;
        });
      }
      root.classList.toggle("dark", params.get("globals") === "theme:dark");
      globalThis.__STORYBOOK_ADDONS_CHANNEL__ = { emit: (_event, { storyId }) => show(storyId) };
      show(params.get("id"));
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
  await expect(page.getByText(/No visual changes · 2 views checked across 1 story/)).toBeVisible();
});

test("ignores a repaint that ends with the same page", async ({ page }, info) => {
  const stories = ["public-questions--ask"];
  const roundedBox = `article { width: 21px; height: 21px; margin: 10px; font-size: 0;
      border: 1px solid green; border-radius: 7px; box-shadow: 0 0 0 3px rgb(0 128 0 / 50%) }
    article::after { content: ""; position: absolute; top: 14px; left: 0; width: 60px; height: 3px }`;

  catalogue(info.outputPath("base"), stories, roundedBox);
  catalogue(
    info.outputPath("candidate"),
    stories,
    roundedBox +
      " @keyframes flash { from { background: red } } article::after { animation: flash 200ms }",
  );
  const { report } = review(info);

  await page.goto(report);
  await expect(page.getByText(/No visual changes · 2 views checked across 1 story/)).toBeVisible();
});

test("ignores colours Chrome rounded differently but reports a slightly larger change", async ({
  page,
}, info) => {
  const stories = ["admin-rich-editor--formatting"];

  catalogue(info.outputPath("base"), stories, "article { background: rgb(100 100 100) }");
  catalogue(
    info.outputPath("candidate"),
    stories,
    `article { background: rgb(102 98 102) }
     @media (min-width: 501px) { article { background: rgb(100 100 103) } }`,
  );
  const { report, outputs } = review(info);

  expect(outputs).toContain(
    "| Examples / admin-rich-editor--formatting | Unchanged | — | 🟡 Changed |",
  );
  await page.goto(report);
  await expect(page.getByRole("heading", { level: 3 })).toHaveText("Desktop, light Changed");
});

// More stories than pages the tool opens at once, so most are shown in a page already in use.
const manyStories = Array.from({ length: 8 }, (_, i) => `any-component--${i + 1}`);

test("finds the one story that changed among many", async ({ page }, info) => {
  catalogue(info.outputPath("base"), manyStories);
  catalogue(
    info.outputPath("candidate"),
    manyStories,
    '[data-story-ready="any-component--8"] article { color: blue }',
  );
  const { report, outputs } = review(info);

  expect(outputs).toContain("1 changed · 0 added · 0 removed · 16 views checked across 8 stories");
  expect(outputs).toContain("| Examples / any-component--8 | 🟡 Changed | — | 🟡 Changed |");
  await page.goto(report);
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "Mobile, light Changed",
    "Desktop, light Changed",
  ]);
});

test("ignores what an earlier story left on the page", async ({ page }, info) => {
  catalogue(info.outputPath("base"), manyStories);
  catalogue(
    info.outputPath("candidate"),
    manyStories,
    'html:not([data-shown="1"]) article { color: blue }',
  );
  const { report } = review(info);

  await page.goto(report);
  await expect(
    page.getByText(/No visual changes · 16 views checked across 8 stories/),
  ).toBeVisible();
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

  expect(outputs).toContain(
    "| Examples / layout--header | 🟡 Changed (light), 🟡 Changed (dark) | Unchanged | Unchanged |",
  );
  await page.goto(report);
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "Mobile, light Changed",
    "Mobile, dark Changed",
  ]);
  await page.getByRole("link", { name: "Mobile · dark" }).click();
  await expect(page.locator(":target")).toHaveText(
    "Examples / layout--header Mobile, dark Changed",
  );
  await expect(page.locator(":target")).toBeInViewport();
  await page.getByText("Pixel diff", { exact: true }).first().click();
  await expect(page.getByAltText("Pixel diff screenshot").first()).toBeVisible();
});

test("explains a tablet-only resize of the post editor", async ({ page }, info) => {
  const stories = ["admin-posts--edit"];
  const original = "article { height: 48px }";

  catalogue(info.outputPath("base"), stories, original);
  catalogue(
    info.outputPath("candidate"),
    stories,
    original + " @media (width: 820px) { article { height: 80px } }",
  );
  const { report, outputs } = review(info);

  expect(outputs).toContain(
    "| Examples / admin-posts--edit | Unchanged | 🟡 Changed | Unchanged |",
  );
  await page.goto(report);
  await page.getByRole("link", { name: "Tablet" }).click();
  await expect(page.locator(":target")).toHaveText(
    "Examples / admin-posts--edit Tablet, light Changed",
  );
  await expect(
    page.getByText(/Before 820 × 80 px.*After 820 × 112 px.*sizes differ/),
  ).toBeVisible();
  await expect(page.getByAltText("Pixel diff screenshot")).toHaveCount(0);
});

test("captures the open gallery down to the bottom of each viewport", async ({ page }, info) => {
  const stories = ["public-posts--open-lightbox"];
  const overlay = '<div role="dialog" style="position: fixed; inset: 0"></div>';
  const article = "article { height: 2000px }";

  catalogue(info.outputPath("base"), stories, article, overlay);
  catalogue(
    info.outputPath("candidate"),
    stories,
    article + ' [role="dialog"] { border-bottom: 1px solid red }',
    overlay,
  );
  const { report, outputs } = review(info);

  expect(outputs).toContain(
    "| Examples / public-posts--open-lightbox | 🟡 Changed | 🟡 Changed | 🟡 Changed |",
  );
  await page.goto(report);
  const screenshots = page.getByAltText("After screenshot");

  await expect(screenshots).toHaveCount(3);
  expect(
    await screenshots.evaluateAll((images: HTMLImageElement[]) =>
      images.map((image) => [image.naturalWidth, image.naturalHeight]),
    ),
  ).toEqual([
    [390, 844],
    [820, 1180],
    [1440, 1000],
  ]);
});

test("includes the fixed bottom bar in mobile navigation comparisons", async ({ page }, info) => {
  const stories = ["layout--mobile-header"];

  catalogue(info.outputPath("base"), stories);
  catalogue(
    info.outputPath("candidate"),
    stories,
    "article::after { content: ''; position: fixed; inset: auto 0 0; height: 48px; background: green }",
  );
  const { report, outputs } = review(info);

  expect(outputs).toContain("| Examples / layout--mobile-header | 🟡 Changed | — | — |");
  await page.goto(report);
  await expect(page.getByRole("heading", { level: 3 })).toHaveText("Mobile, light Changed");
});

test("captures a sticky bar at the end of a long page, not over its middle", async ({
  page,
}, info) => {
  const stories = ["admin-posts--create"];
  const longPage = `#storybook-root { display: flex; flex-direction: column; height: 2000px }
    article { margin-top: auto; background: green }`;

  catalogue(info.outputPath("base"), stories, longPage);
  catalogue(
    info.outputPath("candidate"),
    stories,
    longPage + " article { position: sticky; bottom: 0 }",
  );
  const { report } = review(info);

  await page.goto(report);
  await expect(page.getByText(/No visual changes · 3 views checked across 1 story/)).toBeVisible();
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
  expect(outputs).toContain("Examples / public-questions--ask");
  expect(outputs).toContain("Missing");
  await page.goto(report);
  await expect(page.getByText(/After.*Missing/)).toHaveCount(2);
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
  expect(outputs).toContain("Incomplete review · 1 of 3 views failed");
  expect(outputs).toContain(
    "| Examples / admin-posts--list | ⚠️ Capture failed | 🟡 Changed | 🟡 Changed |",
  );
  await page.goto(report);
  await expect(page.getByRole("navigation").getByText("Capture failed")).toBeVisible();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "Mobile, light Capture failed",
    "Tablet, light Changed",
    "Desktop, light Changed",
  ]);
});

test("reports a single changed mobile pixel and distinguishes added and removed stories", async ({
  page,
}, info) => {
  const posts = ["any-component--demo", "public-post-card--with-image"];

  catalogue(info.outputPath("base"), [...posts, "old--deleted"]);
  catalogue(
    info.outputPath("candidate"),
    [...posts, "new--added"],
    '@media (max-width: 500px) { article::after { content: ""; display: block; position: absolute; top: 22px; width: 1px; height: 1px; background: red } }',
  );
  const { report, outputs } = review(info);

  expect(outputs).toContain("changed=true");
  expect(outputs).toContain("2 changed · 1 added · 1 removed · 8 views checked across 4 stories");
  expect(outputs).toContain("| Examples / any-component--demo | 🟡 Changed | — | Unchanged |");
  expect(outputs).toContain(
    "| Examples / public-post-card--with-image | 🟡 Changed | — | Unchanged |",
  );
  expect(outputs).toContain("| Examples / new--added | 🟢 Added | — | 🟢 Added |");
  expect(outputs).toContain("| Examples / old--deleted | 🔴 Removed | — | 🔴 Removed |");
  await page.goto(report);
  await page.getByRole("link", { name: "Examples / new--added" }).click();
  await expect(page.getByRole("heading", { name: "Examples / new--added" })).toBeInViewport();
  await expect(page.getByRole("heading", { name: "Mobile, light Added" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Mobile, light Removed" })).toBeVisible();
});

test("keeps catalogue text inside one comment row and renders it as plain text", async ({
  page,
}, info) => {
  catalogue(info.outputPath("base"), []);
  catalogue(info.outputPath("candidate"), ["layout--mobile-header"]);
  const name = "Poziv | <img src=x>\nVISUAL_REVIEW\nchanged=false @team";

  writeFileSync(
    info.outputPath("candidate", "index.json"),
    JSON.stringify({
      entries: { "layout--mobile-header": { type: "story", title: "Džemat", name } },
    }),
  );
  const { report, outputs } = review(info);

  expect(outputs).toContain("0 changed · 1 added · 0 removed");
  expect(outputs).toContain(
    "Džemat / Poziv &#124; &#60;img src=x&#62; VISUAL&#95;REVIEW changed=false &#64;team | 🟢 Added | — | — |",
  );
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(report);
  const index = page.getByRole("navigation");

  await expect(index.getByRole("link").first()).toHaveText("Džemat / " + name);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await index.getByRole("link", { name: "Mobile" }).click();
  await expect(page.locator(":target")).toHaveText("Džemat / " + name + " Mobile, light Added");
  await expect(page.getByRole("heading", { level: 2, name: /Džemat/ })).toHaveText(
    "Džemat / " + name,
  );
  await expect(page.getByRole("img")).toHaveCount(1);
});
