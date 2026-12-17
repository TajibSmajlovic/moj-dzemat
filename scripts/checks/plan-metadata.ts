import { withoutCodeFences } from "./markdown";

type PlanFinding = {
  kind: string;
  impact: string;
  fix: string;
};

const TASK_ITEM = /^\s*[-*][\t ]+\[([ xX])\]/u;
const HEADING = /^#{1,6}\s/u;
const ACCEPTANCE_HEADING = /^#{2,6}\s+Acceptance criteria\s*$/iu;

/** Checked and open task items under the plan's `Acceptance criteria` heading. */
export function acceptanceCriteria(contents: string): { done: number; open: number } {
  const lines = withoutCodeFences(contents).replaceAll("\r\n", "\n").split("\n");
  const start = lines.findIndex((line) => ACCEPTANCE_HEADING.test(line));
  const criteria = { done: 0, open: 0 };

  if (start === -1) {
    return criteria;
  }

  for (const line of lines.slice(start + 1)) {
    if (HEADING.test(line)) {
      break;
    }

    const mark = TASK_ITEM.exec(line)?.[1];

    if (mark === " ") {
      criteria.open += 1;
    } else if (mark) {
      criteria.done += 1;
    }
  }

  return criteria;
}

function isFinishedPlan(contents: string): boolean {
  const { done, open } = acceptanceCriteria(contents);

  return done > 0 && open === 0;
}

function metadataOf(contents: string): string {
  return withoutCodeFences(contents).replaceAll("\r\n", "\n").split(/^##\s/mu, 1)[0] ?? "";
}

export const PLAN_DOCUMENT = /^docs\/exec-plans\/(?:active|completed)\//u;

/** Checks an active or completed plan against the rules of its folder. */
export function checkPlanDocument(document: string, contents: string): PlanFinding[] {
  return document.startsWith("docs/exec-plans/active/")
    ? checkPlanMetadata(contents).findings
    : checkCompletedPlan(contents);
}

/** A plan in `completed/` must say so, so its state never depends on its folder alone. */
function checkCompletedPlan(contents: string): PlanFinding[] {
  if (/^Status:[\t ]*completed[\t ]*$/mu.test(metadataOf(contents))) {
    return [];
  }

  return [
    {
      kind: "invalid-completed-plan-status",
      impact: "A plan in completed/ does not record that it is complete.",
      fix: "Set `Status: completed`, or move the plan back to active/ if work remains.",
    },
  ];
}

export function checkPlanMetadata(contents: string): {
  updated: string | null;
  findings: PlanFinding[];
} {
  const findings: PlanFinding[] = [];
  const metadata = metadataOf(contents);

  if (isFinishedPlan(contents)) {
    findings.push({
      kind: "finished-active-plan",
      impact: "Every acceptance criterion is checked, but the plan is still listed as active.",
      fix: "Record the final evidence, then run `npm run plan:complete -- <plan path>`; or uncheck criteria that still lack evidence.",
    });
  }

  if (!/^Status:[\t ]*active[\t ]*$/mu.test(metadata)) {
    findings.push({
      kind: "invalid-active-plan-status",
      impact: "Active-plan ownership and completion state are ambiguous.",
      fix: "Add an exact `Status: active` line or move a completed plan to completed/.",
    });
  }

  if (!/^Owner:[\t ]*\S[^\n]*$/mu.test(metadata)) {
    findings.push({
      kind: "missing-active-plan-owner",
      impact: "The active plan has no accountable owner.",
      fix: "Add `Owner: person or agent role` before the plan sections.",
    });
  }

  const updated = /^Updated:[\t ]*(\d{4}-\d{2}-\d{2})[\t ]*$/mu.exec(metadata)?.[1];

  if (!updated) {
    findings.push({
      kind: "missing-active-plan-date",
      impact: "Plan freshness cannot be determined.",
      fix: "Add `Updated: YYYY-MM-DD` and refresh it after meaningful work sessions.",
    });

    return { updated: null, findings };
  }

  const date = new Date(`${updated}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== updated) {
    findings.push({
      kind: "invalid-active-plan-date",
      impact: `The Updated date is not a real calendar date: ${updated}.`,
      fix: "Use a real UTC calendar date in YYYY-MM-DD form.",
    });

    return { updated: null, findings };
  }

  return { updated, findings };
}
