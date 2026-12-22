---
name: moj-dzemat-design
description: Use when designing, implementing or reviewing responsive public and admin interfaces for Moj Džemat, including navigation, publishing, galleries, motion and accessibility.
---

# Moj Džemat interface

Start with [design](../../../docs/DESIGN.md) and [frontend](../../../docs/FRONTEND.md). Find the owning feature, route, stories and browser tests. Walk through the task using its real Bosnian labels. Preserve Inter, Lora, semantic colors, the local identity, both themes and public visibility settings.

## Decisions to preserve

- Keep the four public destinations in reach of a thumb. Put the guest or editor entry beside the theme control. Keep social links and credits in the footer. Hide the bottom bar while a modal or fullscreen gallery owns the screen. Restore focus and position on close.
- Keep filters on one line and reveal the active filter without scrolling the document. Check a return from a filtered or paginated archive. Check posts without photos, long titles and obituary posters. A label must not cover the face or name.
- Size admin tables and form columns by available content width. Test a title with both flags. Open drawers at the trigger edge. Keep actions, errors and the notification outcome reachable with a keyboard.
- Keep type cards before new posts. For a new Smrtovnica, put the upload first. Preserve image reading, manual edits, validation, previews and publication rules. Avoid extra editor inputs for visual changes.
- Use existing React Router links, Radix dialogs, Embla, Motion, CSS and the View Transition API. Make the primary task work with reduced motion. Keep browser zoom available.

For a design question the project guides leave open, consult the relevant reference in `~/Work/design-skills` if it is available. For example, use the motion references for carousel timing and Impeccable for an accessibility review. Keep those sources outside the project and prefer the project's decisions when guidance differs.

## Check the result

Use [the project runtime](../moj-dzemat-agent-runtime/SKILL.md) and [verification guide](../moj-dzemat-verification/SKILL.md). Check narrow phones from 320 px, 820 px for gallery controls, 864–912 px for admin titles, landscape and desktop. Check text zoom, safe areas, visible focus, Tab, Shift+Tab and Escape. Distinguish browser emulation from physical device checks. Compare the relevant Storybook states. Report any unverified behavior.

Use confirmed local-only CodeScene measurements. Report missing scores explicitly. Each rated new or changed file needs at least 9.0 and changed files must retain their base score.
