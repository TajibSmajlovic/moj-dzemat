import fs from "node:fs";
import path from "node:path";

import { toPosix } from "./architecture-imports";

export const STORY_COVERAGE = "stories/coverage.md";

const COVERED_DIRECTORIES = ["app/components", "app/features"];
const ROW_LINK = /^\|\s*\[[^\]]*\]\(([^)]+)\)/gmu;

/**
  TSX modules in `app/components/` and `app/features/` that have no row in the
  coverage table. A row for a deleted module is a broken link, which the docs
  check already reports.
 */
export function uncoveredComponents(rootDir: string): string[] {
  const contents = fs.readFileSync(path.join(rootDir, STORY_COVERAGE), "utf8");
  const listed = new Set(
    Array.from(contents.matchAll(ROW_LINK), (row) =>
      toPosix(path.join(path.dirname(STORY_COVERAGE), row[1] ?? "")),
    ),
  );

  return COVERED_DIRECTORIES.flatMap((directory) =>
    fs.readdirSync(path.join(rootDir, directory), { withFileTypes: true, recursive: true }),
  )
    .filter((entry) => entry.isFile())
    .map((entry) => toPosix(path.relative(rootDir, path.join(entry.parentPath, entry.name))))
    .filter((file) => file.endsWith(".tsx") && !file.endsWith(".test.tsx") && !listed.has(file));
}
