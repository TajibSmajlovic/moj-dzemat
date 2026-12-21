import { expect, it } from "vitest";

import { visualReport, type StoryReview } from "../../../scripts/storybook/visual-report";

it("keeps every affected story reachable when the comment folds the long list", () => {
  const stories = Array.from({ length: 12 }, (_, index): StoryReview => ({
    name: `Example ${index + 1}`,
    views: [
      ["Mobile", "light"],
      ["Desktop", "light"],
    ],
    findings: [{ view: ["Desktop", "light"], kind: "Changed", figures: [] }],
  }));
  const { markdown } = visualReport(stories);
  const [preview, more] = markdown.split("<details>", 2);

  expect(preview).toContain(
    "12 changed · 0 added · 0 removed · 24 views checked across 12 stories",
  );
  expect(preview).toContain("| Story | Mobile | Tablet | Desktop |");
  expect(preview).toContain("| Example 10 | Unchanged | — | 🟡 Changed |");
  expect(preview).not.toContain("Example 11");
  expect(more).toContain("Show 2 more");
  expect(more).toContain("| Example 11 | Unchanged | — | 🟡 Changed |");
  expect(more).toContain("| Example 12 | Unchanged | — | 🟡 Changed |");
});
