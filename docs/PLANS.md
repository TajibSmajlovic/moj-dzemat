# Execution Plans

Execution plans are durable state for work that cannot be safely reconstructed
from one task conversation. They record what is true, what remains, and how the
result was verified. A plan is not permission to deploy, mutate external
systems, stage, or commit.

## When to create a plan

Create a checked-in plan when work:

- spans multiple agent sessions or handoffs;
- changes data, migrations, deployment, security, or recovery behavior;
- has multiple dependent milestones or a meaningful rollback path; or
- needs decisions and unexpected findings preserved for later work.

Small, atomic changes do not need a plan.

One plan covers one pull request. Work for a later pull request gets its own
plan, which links to the completed one.

## Location and naming

- Active: `docs/exec-plans/active/YYYY-MM-DD-short-name.md`
- Completed: `docs/exec-plans/completed/YYYY-MM-DD-short-name.md`
- Known debt: `docs/exec-plans/tech-debt-tracker.md`

Create the `active/` directory only when an active plan exists. Empty
directories and placeholder plans are not retained.

The folders are the list of plans; nothing needs to link to a plan. Run
`npm run docs:check` to verify links, anchors, documented npm scripts, and
active-plan metadata. Every other document under `docs/` must be reachable by
links from `AGENTS.md`. Design documents and product specifications also require
a direct link from their designated index; links between otherwise disconnected
documents do not make them discoverable.

## Required active-plan shape

Start every active plan with:

```text
# Concrete objective

Status: active
Updated: YYYY-MM-DD
Owner: person or agent role
```

Then record acceptance criteria, verified starting state, milestones with
current status, decisions and reasons, unexpected findings, validation
evidence, recovery, and remaining work. Use facts and exact commands. Do not
copy a task transcript.

End each milestone with focused checks. The
[full verification](development/testing.md#full-verification) runs once, right before
the pull request opens, so its acceptance criterion stays open until then.

Write acceptance criteria as Markdown task items (`- [ ]`) under an
`Acceptance criteria` heading. Include only what can be proven before the merge.
Check an item only when its evidence is in the plan. Task items elsewhere do not
count.

Update `Updated` after every meaningful work session. `npm run docs:check`
requires active status, a nonempty owner, and a real calendar date. It also
fails when every acceptance criterion of an active plan is checked, and when a
plan in `completed/` lacks `Status: completed`. These structural checks run in
verification and CI. `npm run agent:gc` additionally reports future dates and
plans more than 14 calendar days old; age alone does not fail CI.

## Completing a plan

Complete a plan before its pull request merges. CI runs
`npm run docs:check -- --merge` on every pull request and fails while a plan is
in `active/`, so none can be forgotten on `master`.

1. Replace milestone state with the actual result.
2. Record exact verification results and remaining limitations.
3. Move what must outlive the plan to a maintained home, because readers treat
   completed plans as history:
   - Decisions that explain current behavior, such as why a dependency was
     chosen or a security policy relaxed, go to the design document, guide, or
     product specification that owns the area. When none fits, add a design
     document to [the design index](design-docs/index.md).
   - Accepted limitations that still require future work go to the
     [tech-debt tracker](exec-plans/tech-debt-tracker.md).
   - Checks that need the deployed site or a real device go to the GitHub issue
     behind the pull request. Write `Part of #N` instead of `Closes #N`, so the
     issue stays open until the owner has done them.
   - Problems found outside the plan's scope go to GitHub issues. Propose them
     to the owner, who decides whether to file them.
4. Run `npm run plan:complete -- docs/exec-plans/active/YYYY-MM-DD-name.md`.
   It refuses while any acceptance criterion is open. Otherwise it sets
   `Status: completed` and today's `Updated` date, moves the file to
   `completed/`, rewrites links to the old path, and removes an empty `active/`
   folder. Nothing is staged.
5. Run `npm run docs:check -- --merge`.

Do not mark a plan complete because time or context ran out.

## Completed plans

[Completed plans](exec-plans/completed/) are dated historical records. Their
starting state, test counts, and completion-time branch or deployment status
describe that work session. Use the maintained guides linked from
[AGENTS.md](../AGENTS.md) for current behavior and commands, and the
[debt tracker](exec-plans/tech-debt-tracker.md) for unresolved limitations.
