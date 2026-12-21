export type View = [size: "Mobile" | "Tablet" | "Desktop", theme: "light" | "dark"];
export type Figure = { label: "Before" | "After" | "Pixel diff"; png: Buffer };
export type Finding = { figures: Figure[] } & (
  { kind: "Added" | "Removed" | "Changed" } | { kind: "Capture failed"; reasons: string[] }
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
  const rows = affected.map(
    (story, i) =>
      `<tr><th scope="row"><a href="#story-${i}">${label(story.name)}</a></th><td>${status(story, "Mobile")}</td><td>${status(story, "Tablet")}</td><td>${status(story, "Desktop")}</td></tr>`,
  );
  const index =
    rows.length > 1
      ? `<table aria-label="Affected stories"><thead><tr><th>Story</th><th>Mobile</th><th>Tablet</th><th>Desktop</th></tr></thead><tbody>${rows.join("")}</tbody></table>`
      : "";
  const sections = affected.map(
    ({ name, findings }, i) =>
      `<section id="story-${i}"><h2>${label(name)}</h2>${findings.map((f) => panel(f.view, f)).join("")}<a href="#top">Back to overview</a></section>`,
  );

  return index + sections.join("");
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

function panel(view: View, finding: Finding) {
  const heading = `<h3>${view.join(", ")} <span>${finding.kind}</span></h3>`;
  const diagnostic =
    finding.kind === "Capture failed"
      ? `<p class="failure">${finding.reasons.join("<br>")}. See the capture log for details.</p>`
      : "";
  const figures = finding.figures.map(({ label, png }) => {
    const image = `<img alt="${label} screenshot" src="data:image/png;base64,${png.toString("base64")}">`;

    return label === "Pixel diff"
      ? `<details><summary>Pixel diff</summary>${image}</details>`
      : `<figure><figcaption>${label}</figcaption>${image}</figure>`;
  });

  return `${heading}${diagnostic}${figures.length ? `<div class="screenshots ${view[0].toLowerCase()}">${figures.join("")}</div>` : ""}`;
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
  .failure { color: #923711; overflow-wrap: anywhere; }
  a { color: #175c45; text-underline-offset: 3px; }
  table { border-collapse: collapse; width: min(100%, 920px); text-align: left; font-size: .92rem; }
  thead { background: #e7efe9; }
  tbody { background: #fffefa; }
  th, td { border-bottom: 1px solid #d9ded6; padding: 8px clamp(4px, 1vw, 14px); }
  tbody th { font-weight: 500; }
  h2, th { overflow-wrap: anywhere; }
  section { margin-top: 32px; padding-top: 20px; border-top: 1px solid #d9ded6; }
  .screenshots { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  .mobile { max-width: 796px; }
  figure { margin: 0; min-width: 0; }
  figure:only-child { grid-column: 1 / -1; }
  figcaption { font-weight: 600; margin-bottom: 6px; }
  img { display: block; max-width: 100%; height: auto; outline: 1px solid #d9ded6; border-radius: .5rem; background: white; }
  details { grid-column: 1 / -1; }
  summary { color: #175c45; cursor: pointer; margin-bottom: 6px; }
  @media (max-width: 800px) { .screenshots { grid-template-columns: minmax(0, 1fr); } }
</style>
</head>
<body><main id="top"><header><h1>Moj Džemat · Visual review</h1><p>${summary}</p></header>${sections}</main></body>
</html>
`;
}
