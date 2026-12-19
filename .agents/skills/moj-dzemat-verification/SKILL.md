---
name: moj-dzemat-verification
description: Use when choosing focused checks, verifying user flows in a browser, running final verification, or reviewing garbage-collection reports for Moj Džemat.
user-invocable: false
metadata:
  internal: true
---

# Verify a Moj Džemat change

Run one verification workflow per checkout. Use separate worktrees for concurrent
workflows. For a user-visible bug, reproduce it through the closest browser path
before editing, then repeat that path after the fix.

## Choose the checks

For product changes, use the [product specs](../../../docs/product-specs/index.md)
as the feature map. Follow **Acceptance evidence** in the relevant spec or the
linked PWA or Web Push guide. For each affected entry point, identify who acts,
what state they need and what they should see afterward. Check which outcomes
the existing tests assert. If a spec is missing or stale, trace the routes and
tests and report the gap.

Run focused checks while iterating. Replace the Q&A paths with the affected tests.

- For business rules and database effects, run `npm run test:run -- tests/unit/qa tests/integration/qa`.
- For public and admin workflows, run `npm run test:e2e -- tests/e2e/qa.spec.ts`.
  The main suite blocks service workers. Use `npm run test:pwa` for production
  PWA behavior.
- For shared UI and stories, run `npm run test:storybook`. For cold starts,
  isolation and cleanup, run `npm run agent:smoke`.
- For static checks, Git hooks and unused code, use the
  [testing guide](../../../docs/development/testing.md#static-checks-and-git-hooks).

If tests fail to start, check the [local setup](../../../CONTRIBUTING.md#local-setup).
When dependencies, the generated Prisma client or the test database belong to
another branch, retry in a clean checkout and report which environment passed.

## Verify the user flow

For user-visible changes, exercise each affected path in the browser. Start an
[isolated runtime](../moj-dzemat-agent-runtime/SKILL.md) with `npm run agent:start`.
Wait for the ready URL and use the seeded fixtures. Capture first-load console
errors and failed requests with sensitive details removed. Confirm hydration
by changing the theme or using another JavaScript control. On unexpected behavior,
follow the [runtime troubleshooting steps](../../../docs/development/agent-runtime.md#runtime-inspection-and-troubleshooting)
before continuing.

Use the same links, labels and controls as the user. Inspect the rendered result
at the affected viewport. After a write, reopen the saved item or check it from
the affected user's view. For example, after **Sakrij** on an answered question,
verify as a signed-out visitor that it disappeared from `/pitanja-i-odgovori`
and its previously working detail URL returns 404. After **Prikaži**, confirm
the question reappears and the same URL works again.

Record the action and observed result. Save relevant redacted screenshots or
traces outside the checkout and runtime directory. Even on failure, use the
runtime's exact manifest to stop only the instance you started. Confirm the
evidence still exists after cleanup.

## Finish verification

When a change meets the last acceptance criterion of an active plan, finish the
plan in the same change with [`npm run plan:complete`](../../../docs/PLANS.md#completing-a-plan)
before running `npm run docs:check`.

Run [`npm run agent:verify`](../../../docs/development/testing.md#full-verification)
as the authoritative final check. Report the focused and full results, user flows checked,
evidence paths and any unverified paths with the missing prerequisite or failure.
Distinguish a product failure from a stale spec or a broken test setup. Keep
unexplained failures visible even if a retry passes.

For a maintenance report, `npm run agent:gc` checks documentation, architecture,
unused code and abandoned runtime state without deleting or rewriting files.
