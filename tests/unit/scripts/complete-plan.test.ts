import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { checkAgentDocs } from "../../../scripts/checks/docs";
import { completePlan } from "../../../scripts/plans/complete";

const fixtureRoots: string[] = [];

afterEach(() => {
  for (const root of fixtureRoots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

function fixture(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "moj-dzemat-plans-"));

  fixtureRoots.push(root);

  for (const [file, contents] of Object.entries(files)) {
    const absolute = path.join(root, file);

    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, contents);
  }

  return root;
}

const read = (root: string, file: string) => fs.readFileSync(path.join(root, file), "utf8");

function plan(criteria: string): string {
  return [
    "# Ship reminders",
    "",
    "Status: active",
    "Updated: 2026-12-01",
    "Owner: maintainer",
    "",
    "### Acceptance criteria",
    "",
    criteria,
    "",
    "## Remaining work",
    "",
    "- [ ] Not an acceptance criterion.",
    "",
  ].join("\n");
}

const ACTIVE = "docs/exec-plans/active/2026-12-01-reminders.md";
const COMPLETED = "docs/exec-plans/completed/2026-12-01-reminders.md";
const INDEX = [
  "# Execution Plans",
  "",
  "## Active plans",
  "",
  "- [Reminders](exec-plans/active/2026-12-01-reminders.md)",
  "",
  "## Completed plans",
  "",
  "Dated records.",
  "",
  "- [Older](exec-plans/completed/2026-01-01-older.md)",
  "",
].join("\n");

function repository(criteria: string) {
  return fixture({
    "package.json": JSON.stringify({ scripts: {} }),
    "AGENTS.md": "[Plans](docs/PLANS.md)",
    "docs/PLANS.md": INDEX,
    "docs/design.md": "See [the plan](exec-plans/active/2026-12-01-reminders.md#remaining-work).\n",
    [ACTIVE]: plan(criteria),
    "docs/exec-plans/completed/2026-01-01-older.md":
      "# Older\n\nStatus: completed\nUpdated: 2026-01-01\nOwner: maintainer\n",
  });
}

describe("plan completion", () => {
  it("moves a finished plan to completed/ and rewrites its index entry and links", () => {
    const root = repository("- [x] Reminders send on time.\n- [X] Taps open the date.");

    expect(completePlan(root, ACTIVE, "2026-12-20")).toBe(COMPLETED);

    expect(fs.existsSync(path.join(root, "docs/exec-plans/active"))).toBe(false);
    expect(read(root, COMPLETED)).toContain("Status: completed\nUpdated: 2026-12-20\n");
    expect(read(root, "docs/PLANS.md")).toBe(
      [
        "# Execution Plans",
        "",
        "## Active plans",
        "",
        "## Completed plans",
        "",
        "Dated records.",
        "",
        "- [Reminders](exec-plans/completed/2026-12-01-reminders.md)",
        "- [Older](exec-plans/completed/2026-01-01-older.md)",
        "",
      ].join("\n"),
    );
    expect(read(root, "docs/design.md")).toBe(
      "See [the plan](exec-plans/completed/2026-12-01-reminders.md#remaining-work).\n",
    );
  });

  it("refuses a plan with open acceptance criteria and changes nothing", () => {
    const root = repository("- [x] Reminders send on time.\n- [ ] Taps open the date.");

    expect(() => completePlan(root, ACTIVE, "2026-12-20")).toThrow(
      "1 of 2 acceptance criteria are open.",
    );
    expect(read(root, ACTIVE)).toBe(
      plan("- [x] Reminders send on time.\n- [ ] Taps open the date."),
    );
    expect(read(root, "docs/PLANS.md")).toBe(INDEX);
  });

  it("refuses a path outside the active plans folder", () => {
    const root = repository("- [x] Reminders send on time.");

    expect(() =>
      completePlan(root, "docs/exec-plans/completed/2026-01-01-older.md", "2026-12-20"),
    ).toThrow("Expected an active plan");
  });
});

describe("plan lifecycle check", () => {
  const documents = ["AGENTS.md", "docs/PLANS.md", ACTIVE];

  it("flags an active plan whose every acceptance criterion is checked", () => {
    const root = repository("- [x] Reminders send on time.");

    expect(checkAgentDocs(root, documents).map((finding) => finding.kind)).toContain(
      "finished-active-plan",
    );
  });

  it("accepts an active plan with an open acceptance criterion", () => {
    const root = repository("- [x] Reminders send on time.\n- [ ] Taps open the date.");

    expect(checkAgentDocs(root, documents).map((finding) => finding.kind)).not.toContain(
      "finished-active-plan",
    );
  });

  it("requires a completed status in completed/", () => {
    const root = repository("- [ ] Reminders send on time.");
    const older = "docs/exec-plans/completed/2026-01-01-older.md";

    fs.writeFileSync(path.join(root, older), "# Older\n\nStatus: active\n");

    expect(
      checkAgentDocs(root, ["AGENTS.md", "docs/PLANS.md", older]).map((finding) => finding.kind),
    ).toEqual(["invalid-completed-plan-status"]);
  });
});
