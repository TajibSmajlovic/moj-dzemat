export type View = [size: "Mobile" | "Desktop", theme: "light" | "dark"];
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
  const changed = affected.filter((story) =>
    story.findings.some((f) => f.kind !== "Capture failed"),
  ).length;
  const total = stories.reduce((count, story) => count + story.views.length, 0);
  const failures = affected.flatMap((story) =>
    story.findings.filter((f) => f.kind === "Capture failed"),
  );
  const incomplete = failures.length > 0;
  const changes = `${changed} of ${stories.length} ${stories.length === 1 ? "story" : "stories"} changed`;
  const views = `${total} ${total === 1 ? "view" : "views"}`;
  const summary = incomplete
    ? `Incomplete review · ${failures.length} of ${views} failed${changed ? ` · ${changes}` : ""}`
    : `${changes} · ${views} checked · All captures successful`;

  const lines = [`**${summary}**`];

  if (incomplete) {
    const reasons = new Set(failures.flatMap((f) => f.reasons));

    lines.push("", ...Array.from(reasons, (reason) => `- ${reason}`));
  }

  if (affected.length) {
    lines.push("", "| Story | Mobile | Desktop |", "| --- | --- | --- |");

    for (const story of affected) {
      lines.push(`| ${story.name} | ${status(story, "Mobile")} | ${status(story, "Desktop")} |`);
    }
  }

  const sections = affected.map(
    ({ name, findings }) =>
      `<section><h2>${name}</h2>${findings.map((f) => panel(f.view.join(", "), f)).join("")}</section>`,
  );

  return {
    html: report(summary, sections.join("")),
    markdown: lines.join("\n"),
    changed: changed > 0,
    incomplete,
  };
}

function status(story: StoryReview, size: View[0]) {
  if (story.views.every((view) => view[0] !== size)) return "—";
  const labels = story.findings
    .filter((f) => f.view[0] === size)
    .map(({ kind, view }) => {
      const theme = view[1] === "light" ? "Light" : "Dark";

      return kind === "Changed" ? theme : `${theme} (${kind.toLowerCase()})`;
    });

  return labels.join(", ") || "Unchanged";
}

function panel(view: string, finding: Finding) {
  const heading = `<h3>${view} <span>${finding.kind}</span></h3>`;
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
  .failure { color: #923711; overflow-wrap: anywhere; }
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
