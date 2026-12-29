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

Hold every new or changed element to [Every element earns its place](../../../docs/DESIGN.md#every-element-earns-its-place) while you design, not only at the end. Take radii from [Corners](../../../docs/DESIGN.md#corners).

For a design question the project guides leave open, consult the relevant reference in `~/Work/design-skills` if it is available. For example, use the motion references for carousel timing, `better-ui/surfaces.md` for nested corners and shadows, `better-layout` for alignment and Impeccable's `layout.md` and `operate.md` for crowded or generic admin screens. Keep those sources outside the project and prefer the project's decisions when guidance differs.

## Check the result

Take a screenshot of the whole screen at 375, 820 and 1440 px and answer the five questions in [Visual change validation](../../../docs/DESIGN.md#visual-change-validation) from the pictures. Reading the code is not enough: misaligned edges, empty halves of cards and unmatched corners show only when rendered. The check is done when all five answers are yes at every width.

Use [the project runtime](../moj-dzemat-agent-runtime/SKILL.md) and [verification guide](../moj-dzemat-verification/SKILL.md). Check narrow phones from 320 px, 820 px for gallery controls, landscape and desktop. Check text zoom, safe areas, visible focus, Tab, Shift+Tab and Escape. Distinguish browser emulation from physical device checks. Compare the relevant Storybook states. Report any unverified behavior.
