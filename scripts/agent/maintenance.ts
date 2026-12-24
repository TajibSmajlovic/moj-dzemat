import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { checkPlanMetadata } from "../checks/plan-metadata";
import { loadOwnedManifest, processIsAlive } from "./runtime";

const projectRoot = path.resolve(import.meta.dirname, "../..");
const ACTIVE_PLAN_MAX_AGE_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

type Finding = {
  kind: string;
  file: string;
  impact: string;
  fix: string;
};

export function checkActivePlans(rootDir: string, now = new Date()): Finding[] {
  const activeDir = path.join(rootDir, "docs", "exec-plans", "active");

  if (!fs.existsSync(activeDir)) return [];

  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const findings: Finding[] = [];

  for (const entry of fs.readdirSync(activeDir, { withFileTypes: true })) {
    if (!entry.isFile() || path.extname(entry.name) !== ".md") continue;

    const absolutePath = path.join(activeDir, entry.name);
    const relativePath = path.relative(rootDir, absolutePath);
    const contents = fs.readFileSync(absolutePath, "utf8");

    const metadata = checkPlanMetadata(contents);

    findings.push(...metadata.findings.map((finding) => ({ ...finding, file: relativePath })));
    if (!metadata.updated) continue;
    const updatedAt = new Date(`${metadata.updated}T00:00:00.000Z`);

    const ageDays = Math.floor((today - updatedAt.getTime()) / DAY_MS);

    if (ageDays < 0) {
      findings.push({
        kind: "future-active-plan-date",
        file: relativePath,
        impact: `The Updated date is ${Math.abs(ageDays)} day(s) in the future.`,
        fix: "Set Updated to the date of the latest completed work session.",
      });
    } else if (ageDays > ACTIVE_PLAN_MAX_AGE_DAYS) {
      findings.push({
        kind: "stale-active-plan",
        file: relativePath,
        impact: `Status: active; Updated: ${metadata.updated}; age: ${ageDays} days; limit: ${ACTIVE_PLAN_MAX_AGE_DAYS} days. The recorded work state may be stale.`,
        fix: "Verify the work state, update the plan, or complete and move it to completed/.",
      });
    }
  }

  return findings;
}

function checkRuntimes(): Finding[] {
  const findings: Finding[] = [];

  for (const entry of fs.readdirSync(os.tmpdir(), { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith("moj-dzemat-agent-")) continue;
    const statePath = path.join(os.tmpdir(), entry.name);
    const manifestPath = path.join(statePath, "manifest.json");

    if (!fs.existsSync(manifestPath)) {
      findings.push({
        kind: "incomplete-runtime",
        file: statePath,
        impact: "temporary state has no ownership manifest.",
        fix: "inspect it manually, then remove it only after confirming no process owns it.",
      });
      continue;
    }

    try {
      const { manifest } = loadOwnedManifest(manifestPath);

      if (!processIsAlive(manifest.pid)) {
        findings.push({
          kind: "stopped-runtime",
          file: statePath,
          impact: "a completed runtime left temporary state behind.",
          fix: `npm run agent:stop -- --manifest ${manifestPath}`,
        });
      }
    } catch (error) {
      findings.push({
        kind: "invalid-runtime",
        file: manifestPath,
        impact: "runtime ownership cannot be established.",
        fix: `inspect the manifest and state manually.\n${error instanceof Error ? error.message : String(error)}`,
      });
    }
  }

  return findings;
}

function runMaintenance(): void {
  const checks: readonly (readonly [string, string, readonly string[]])[] = [
    ["agent documentation", process.execPath, ["--import", "tsx", "scripts/checks/docs.ts"]],
    ["architecture", process.execPath, ["--import", "tsx", "scripts/checks/architecture.ts"]],
    ["unused code", "npm", ["run", "knip"]],
  ];
  let failedChecks = 0;

  for (const [name, command, args] of checks) {
    console.log(`[agent-maintenance] ${name}`);
    const result = spawnSync(command, args, { cwd: projectRoot, stdio: "inherit" });

    if (result.error) console.error(result.error.message);
    if (result.status !== 0) failedChecks += 1;
  }

  console.log("[agent-maintenance] active execution plans");

  const findings = [...checkActivePlans(projectRoot), ...checkRuntimes()];

  for (const { kind, file, impact, fix } of findings) {
    console.error(`MAINTENANCE ${kind}: ${file}\nImpact: ${impact}\nFix: ${fix}`);
  }

  const total = failedChecks + findings.length;

  if (total > 0) {
    console.error(`\n${total} maintenance finding(s). No files were changed.`);
    process.exitCode = 1;
  } else {
    console.log("Agent maintenance check passed. No files were changed.");
  }
}

const entrypoint = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : null;

if (entrypoint === import.meta.url) runMaintenance();
