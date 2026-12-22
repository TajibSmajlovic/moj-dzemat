export type View = [size: "Mobile" | "Tablet" | "Desktop", theme: "light" | "dark"];
export type Figure = { label: "Before" | "After" | "Pixel diff"; png: Buffer };
type Dimensions = [width: number, height: number];
export type Finding = { figures: Figure[] } & (
  | { kind: "Added" | "Removed" }
  | { kind: "Changed"; sizes?: { before: Dimensions; after: Dimensions } }
  | { kind: "Capture failed"; reasons: string[] }
);
export type StoryReview = {
  name: string;
  views: View[];
  findings: (Finding & { view: View })[];
};

export function visualReport(stories: StoryReview[]) {
  const affected = stories.filter((story) => story.findings.length);
  const failures = affected.flatMap((story) =>
    story.findings.filter((finding) => finding.kind === "Capture failed"),
  );
  const counts = { Changed: 0, Added: 0, Removed: 0 };

  for (const story of affected) {
    const change = story.findings.find((finding) => finding.kind !== "Capture failed");

    if (change) counts[change.kind]++;
  }

  const changed = counts.Changed + counts.Added + counts.Removed > 0;
  const total = stories.reduce((count, story) => count + story.views.length, 0);
  const incomplete = failures.length > 0;
  const changes = `${counts.Changed} changed · ${counts.Added} added · ${counts.Removed} removed`;
  const coverage = `${total} ${total === 1 ? "view" : "views"} checked across ${stories.length} ${stories.length === 1 ? "story" : "stories"}`;
  const summary = incomplete
    ? `Incomplete review · ${failures.length} of ${total} views failed${changed ? " · " + changes : ""}`
    : `${changed ? changes : "No visual changes"} · ${coverage}`;

  return {
    html: report(summary, storySections(affected)),
    markdown: comment(
      summary,
      affected,
      failures.flatMap((failure) => failure.reasons),
    ),
    changed,
    incomplete,
  };
}

function comment(summary: string, affected: StoryReview[], reasons: string[]) {
  const lines = [`**${summary}**`];

  if (reasons.length) {
    const unique = [...new Set(reasons)];

    lines.push("", ...unique.slice(0, 5).map((reason) => `- ${reason}`));
    if (unique.length > 5) lines.push("- See the report for all capture errors.");
  }

  const rows = affected.map(
    (story) =>
      `| ${label(story.name)} | ${status(story, "Mobile")} | ${status(story, "Tablet")} | ${status(story, "Desktop")} |`,
  );
  const header = ["| Story | Mobile | Tablet | Desktop |", "| --- | --- | --- | --- |"];
  const visible = 10;

  if (rows.length) lines.push("", ...header, ...rows.slice(0, visible));

  if (rows.length > visible) {
    lines.push(
      "",
      `<details><summary>Show ${rows.length - visible} more</summary>`,
      "",
      ...header,
      ...rows.slice(visible),
      "",
      "</details>",
    );
  }

  return lines.join("\n");
}

function storySections(affected: StoryReview[]) {
  if (!affected.length) return "";
  const index = `<nav aria-labelledby="comparisons">
    <h2 id="comparisons">Jump to a comparison</h2>
    <p>Choose a story or go straight to an affected view.</p>
    <ul>${affected.map((story, i) => indexEntry(story, i)).join("")}</ul>
  </nav>`;
  const sections = affected.map((story, i) => storySection(story, i));

  return index + sections.join("");
}

function storySection({ name, findings }: StoryReview, index: number) {
  const title = label(name);
  const panels = findings.map((finding, position) => {
    const { view, kind } = finding;
    const story = position === 0 ? `<h2>${title}</h2>` : `<p>${title}</p>`;

    return `<div class="view" id="${viewId(index, view)}">
      ${story}
      <h3>${view.join(", ")} <span>${kind}</span></h3>
    </div>${diagnostic(finding)}${screenshots(view, finding.figures)}`;
  });

  return `<section id="story-${index}">${panels.join("")}<a href="#entry-${index}">Back to overview</a></section>`;
}

function viewId(index: number, [size, theme]: View) {
  return `view-${index}-${size}-${theme}`;
}

function indexEntry({ name, views, findings }: StoryReview, index: number) {
  const change = findings.find(({ kind }) => kind === "Added" || kind === "Removed");
  const badge = change ? `<strong>${change.kind}</strong>` : "";
  const links = findings.map(({ view, kind }) => {
    const [size, theme] = view;
    const showTheme = views.some(([width, other]) => width === size && other !== theme);
    const failure = kind === "Capture failed" ? '<span class="failure">Capture failed</span>' : "";

    return `<a href="#${viewId(index, view)}" aria-describedby="entry-${index}">${size}${showTheme ? " · " + theme : ""}${failure}</a>`;
  });

  return `<li><a class="story" id="entry-${index}" href="#story-${index}">${label(name)}</a>${badge}<div>${links.join("")}</div></li>`;
}

// The same catalogue label goes into HTML, a Markdown table and a multiline Actions output.
function label(name: string) {
  return name
    .replaceAll(/\s+/gu, " ")
    .replaceAll(/[&<>|@#*_`[\]\\]/gu, (char) => `&#${char.codePointAt(0)};`);
}

const changeLabels = {
  Changed: "🟡 Changed",
  Added: "🟢 Added",
  Removed: "🔴 Removed",
  "Capture failed": "⚠️ Capture failed",
} satisfies Record<Finding["kind"], string>;

function status(story: StoryReview, size: View[0]) {
  const views = story.views.filter(([width]) => width === size);

  if (!views.length) return "—";
  const labels = story.findings
    .filter((finding) => finding.view[0] === size)
    .map(({ kind, view }) =>
      views.length === 1 ? changeLabels[kind] : `${changeLabels[kind]} (${view[1]})`,
    );

  return labels.join(", ") || "Unchanged";
}

function diagnostic(finding: Finding) {
  if (finding.kind === "Capture failed") {
    return `<p class="failure">${finding.reasons.join("<br>")}. See the capture log for details.</p>`;
  }

  if (finding.kind === "Changed" && finding.sizes) {
    const { before, after } = finding.sizes;

    return `<p>Before ${before.join(" × ")} px → After ${after.join(" × ")} px. Pixel diff unavailable because the sizes differ.</p>`;
  }

  return "";
}

function screenshots([size]: View, figures: Figure[]) {
  if (!figures.length) return "";
  const images = figures.map(({ label, png }) => {
    const image = `<img alt="${label} screenshot" src="data:image/png;base64,${png.toString("base64")}">`;

    return label === "Pixel diff"
      ? `<details><summary>Pixel diff</summary>${image}</details>`
      : `<figure><figcaption>${label}</figcaption>${image}</figure>`;
  });

  return `<div class="screenshots ${size.toLowerCase()}">${images.join("")}</div>`;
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
  main { max-width: 1580px; margin: auto; padding: clamp(16px, 4vw, 48px); overflow-wrap: anywhere; }
  header { border-top: 4px solid #a88853; padding-top: 16px; }
  header p { margin: 8px 0 22px; }
  h1, h2 { font-family: Georgia, serif; color: #1a7459; margin: 0; }
  h1 { font-size: clamp(1.7rem, 4vw, 2.65rem); line-height: 1.2; }
  h3 { font-size: 1rem; margin: 0; }
  h3 span { margin-left: .5rem; background: #edf4ed; color: #175c45; border-radius: .35rem; padding: .2em .5em; font-size: .85em; }
  a { color: #175c45; text-underline-offset: 3px; }
  :target { scroll-margin-top: 16px; }
  nav { max-width: 1100px; }
  nav h2 { font: 650 1.125rem/1.3 system-ui; }
  nav p, .view + p { margin: 3px 0 14px; font-size: .91rem; color: #53665c; }
  .failure, .view + .failure { color: #923711; }
  ul { list-style: none; margin: 0; padding: 0; background: #fffefa; border: 1px solid #dadfd6; border-radius: 14px; }
  li { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 9px 15px; }
  li + li { border-top: 1px solid #e4e7df; }
  nav a { font-weight: 600; line-height: 1.45; text-decoration: none; }
  nav a:hover { text-decoration: underline; }
  li div { margin-left: auto; display: flex; flex-wrap: wrap; gap: 5px; }
  li div a, strong { padding: 6px 11px; border-radius: 24px; background: #edf4ee; color: #1f5949; font: 550 .8125rem/1.4 system-ui; }
  li div a:hover { background: #daebdf; }
  li .failure { display: block; }
  strong { background: #fae9c6; color: #634916; }
  .view { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 16px; margin: 24px 0 8px; padding-top: 12px; border-top: 1px solid #d9ded6; }
  .view p { margin: 0; color: #1a7459; font-weight: 600; }
  section > a { display: inline-block; padding-block: 12px; }
  .screenshots { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  .mobile { max-width: 796px; }
  figure { margin: 0; min-width: 0; }
  figure:only-child { grid-column: 1 / -1; }
  figcaption { font-weight: 600; margin-bottom: 6px; }
  img { display: block; max-width: 100%; height: auto; outline: 1px solid #d9ded6; border-radius: .5rem; background: white; }
  details { grid-column: 1 / -1; }
  summary { color: #175c45; cursor: pointer; margin-bottom: 6px; }
  @media (max-width: 1000px) { .tablet, .desktop { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 800px) {
    .mobile { grid-template-columns: minmax(0, 1fr); }
    li { padding: 10px 12px; gap: 6px; }
    .story { font-size: .92rem; }
    li div { width: 100%; margin: 0; }
    li div a { font-size: .75rem; padding: 8px 10px; }
    strong { font-size: .75rem; padding: 3px 7px; }
  }
</style>
</head>
<body><main id="top"><header><h1>Moj Džemat · Visual review</h1><p>${summary}</p></header>${sections}</main></body>
</html>
`;
}
