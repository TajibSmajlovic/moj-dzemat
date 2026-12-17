import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { acceptanceCriteria } from "../checks/plan-metadata";

const ACTIVE = "docs/exec-plans/active";
const COMPLETED = "docs/exec-plans/completed";
const INDEX = "docs/PLANS.md";
const DOCUMENT_ROOTS = ["AGENTS.md", "ARCHITECTURE.md", "CONTRIBUTING.md", "README.md", "docs"];

export class PlanCompletionError extends Error {
  override name = "PlanCompletionError";
}

/**
 * Performs the mechanical part of completing a plan: status and date, the
 * move to completed/, the index entry and links. Nothing is staged. Writing
 * the final evidence stays a human or agent task.
 */
export function completePlan(rootDir: string, planPath: string, today: string): string {
  const fileName = path.basename(planPath);
  const activePath = path.join(rootDir, ACTIVE, fileName);

  if (path.resolve(rootDir, planPath) !== activePath || !fs.existsSync(activePath)) {
    throw new PlanCompletionError(`Expected an active plan at ${ACTIVE}/${fileName}.`);
  }

  const contents = fs.readFileSync(activePath, "utf8");
  const { done, open } = acceptanceCriteria(contents);

  if (done === 0 || open > 0) {
    throw new PlanCompletionError(
      `${open} of ${done + open} acceptance criteria are open. Check each one only when its evidence is recorded.`,
    );
  }

  const completedPath = path.join(rootDir, COMPLETED, fileName);

  fs.mkdirSync(path.dirname(completedPath), { recursive: true });
  fs.writeFileSync(completedPath, markCompleted(contents, today));
  fs.rmSync(activePath);
  removeIfEmpty(path.dirname(activePath));

  const indexPath = path.join(rootDir, INDEX);

  fs.writeFileSync(indexPath, moveIndexEntry(fs.readFileSync(indexPath, "utf8"), fileName));
  rewriteLinks(rootDir, fileName);

  return path.relative(rootDir, completedPath);
}

function markCompleted(contents: string, today: string): string {
  return contents
    .replace(/^Status:[\t ]*active[\t ]*$/mu, "Status: completed")
    .replace(/^Updated:[\t ]*\d{4}-\d{2}-\d{2}[\t ]*$/mu, () => `Updated: ${today}`);
}

function removeIfEmpty(directory: string): void {
  if (fs.readdirSync(directory).length === 0) {
    fs.rmdirSync(directory);
  }
}

/** Moves the plan's line from Active plans to the top of Completed plans. */
function moveIndexEntry(index: string, fileName: string): string {
  const lines = index.split("\n");
  const entry = takeActiveEntry(lines, fileName);

  // Completed plans are listed newest first.
  lines.splice(
    firstCompletedEntry(lines),
    0,
    entry.replace("exec-plans/active/", "exec-plans/completed/"),
  );

  return lines.join("\n");
}

function takeActiveEntry(lines: string[], fileName: string): string {
  const position = lines.findIndex((line) => line.includes(`exec-plans/active/${fileName}`));

  if (position === -1) {
    throw new PlanCompletionError(`${INDEX} has no Active plans entry for ${fileName}.`);
  }

  const [entry = ""] = lines.splice(position, 1);

  // Keep a single blank line where the entry was.
  if (lines[position - 1] === "" && lines[position] === "") {
    lines.splice(position, 1);
  }

  return entry;
}

function firstCompletedEntry(lines: string[]): number {
  const heading = lines.indexOf("## Completed plans");
  const position = lines.findIndex((line, index) => index > heading && line.startsWith("- ["));

  if (heading === -1 || position === -1) {
    throw new PlanCompletionError(`${INDEX} has no Completed plans list.`);
  }

  return position;
}

function rewriteLinks(rootDir: string, fileName: string): void {
  const from = `exec-plans/active/${fileName}`;
  const to = `exec-plans/completed/${fileName}`;

  for (const document of markdownFiles(rootDir)) {
    const contents = fs.readFileSync(document, "utf8");

    if (contents.includes(from)) {
      fs.writeFileSync(
        document,
        contents.replaceAll(from, () => to),
      );
    }
  }
}

function markdownFiles(rootDir: string): string[] {
  return DOCUMENT_ROOTS.flatMap((entry) => {
    const absolute = path.join(rootDir, entry);

    if (!fs.existsSync(absolute)) {
      return [];
    }

    if (!fs.statSync(absolute).isDirectory()) {
      return absolute;
    }

    return fs
      .readdirSync(absolute, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".md"))
      .map((file) => path.join(absolute, file));
  });
}

function runCli(): void {
  const planPath = process.argv[2];

  if (!planPath) {
    console.error(`Usage: npm run plan:complete -- ${ACTIVE}/YYYY-MM-DD-name.md`);
    process.exitCode = 1;

    return;
  }

  try {
    const rootDir = path.resolve(import.meta.dirname, "../..");
    const moved = completePlan(rootDir, planPath, new Date().toISOString().slice(0, 10));

    console.log(`Moved to ${moved}. Nothing was staged.`);
    console.log(
      "Still to do by hand: replace milestone state with the result, record exact verification, update the tech-debt tracker, then run `npm run docs:check`.",
    );
  } catch (error) {
    if (!(error instanceof PlanCompletionError)) {
      throw error;
    }

    console.error(error.message);
    process.exitCode = 1;
  }
}

const entrypoint = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : null;

if (entrypoint === import.meta.url) runCli();
