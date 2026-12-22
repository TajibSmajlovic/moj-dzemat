# Make reading and publishing work on phones, tablets and desktops

Status: completed
Updated: 2026-12-22
Owner: frontend maintainer

[Issue #216](https://github.com/TajibSmajlovic/moj-dzemat/issues/216) covers one change to the existing public and admin UI.
Start at `cb804a6`. The existing post template work remains independent.

## Acceptance criteria

- [x] Four public destinations, direct admin access, reachable controls and keyboard-safe overlays at phone and tablet widths.
- [x] Readable featured posts, gallery, filters, archive return, dates, contact and questions in both themes.
- [x] Responsive admin navigation, visible post titles, protected edits and clear publication feedback with the existing photo-first obituary workflow.
- [x] Run browser checks, Storybook comparisons and `npm run agent:verify`. Record any device gaps.
- [x] Confirm local-only Code Health per rated file, at least 9.0 and no regression from the base.

## Starting state and decisions

The original tablet layout places carousel arrows outside the content and leaves no
space for a double-flagged title. The mobile question sheet cancels initial focus.
Use existing UI primitives and native view transitions. Keep projects, calendar
and expiry logic in their own tickets. No data migration or publishing rule changes.

## Milestones and evidence

Playwright reproduced the off-screen carousel controls at 820 px, the compressed
double-flagged admin title at 864 px and focus leaving the question dialog.
The responsive suite checks these cases, the photo-first obituary form, the
announcement bar while scrolling and return to a filtered post.

An untouched contact form and a saved post raised false discard warnings during
client navigation. Radix adds its form controls after mount. The editor now
captures their initial values once attached. Browser tests covered all five
new templates, existing posts, contact, questions, dates and announcements.
An edited checkbox still triggers the warning. Returning it to the saved
value clears it.

Follow-up review kept the theme crossfade and rounded navigation, moved the
featured background outside the slides and delayed progress for quick page changes.
The carousel now preserves manual pause when Embla reinitializes on resize.
The 390 px and 820 px checks include changing the viewport after a manual slide.
Brave was used for the local public site. The browser tests exercise widths
from 320 to 1920 px. Real keyboard occlusion, phone cutouts, multi-touch and
older phone performance remain unverified for this redesign. The iPhone
confirmation in the completed template plan applies to the photo workflow.

Frame-by-frame review of a third recording showed the incoming section covering
the shared photo on entry and return. A Playwright check paused the animations
near completion and sampled the center of a solid red test image. It captured
the page background in both directions before the fix. The same check now sees
red above the new page, with navigation still in front of the shared layer.
The contact actions share one row at 320 and 390 px. Their full link names
remain available to screen readers. Both focused tests passed three consecutive
runs. The full and minimal contact examples were checked in both themes at 320,
390, 820 and 1440 px. Twelve dark-mode states at three widths showed no document
overflow.

Pre-PR review in Brave reproduced losing the unsaved-change warning after
reselecting Contact in the sidebar. The editor now keeps its baseline across
same-page navigation and refreshes it on save. Clearing the body, leaving a
blank video row and deleting a saved photo no longer raise false warnings.
Saving a post without required text focuses the editor. A rejected file no
longer replaces the accepted photo in the submission. At 820 px the full
transcription button fits the card. The two-flag hint explains the sort order
without promising the first slot.

Keyboard navigation stops featured rotation, opens the selected gallery photo
and pans within an enlarged photo. Back, forward and back again restore the
same filtered post link. At 390 × 400 px the focused question remains reachable
under the pointer. In Brave, 14 routes at nine widths from 320 to 1920 px had
no document overflow. Additional checks at 320 px used 150% and 200% text.
Only the narrow enlarged-text navigation wraps. Filters stay on one line.

The final `npm run agent:verify` passed 626 unit and integration tests, 84
browser tests, 12 production PWA tests, 216 Storybook tests and the static
and runtime checks. `npm run review:storybook` compared 221 views across 108
stories against `cb804a6` with 35 changed stories, three added and no capture
failures. A regression test now covers changes confined to the bottom bar.
An earlier browser run timed out after saving an announcement, leaving that
test message active for the public check. Both checks passed three subsequent
focused runs and full verification without timeout changes. The cause of that
intermittent delay is unconfirmed.

The CodeScene MCP server analyzes files on this machine. On 2026-12-22 it showed
that the merged change lowered six files below their score at `cb804a6`. A
follow-up split them along existing responsibilities without changing behavior:

| File                                                       | Base | Merged | Final |
| ---------------------------------------------------------- | ---- | ------ | ----- |
| `app/features/posts/admin/components/post-form.tsx`        | 9.26 | 8.52   | 9.41  |
| `app/features/posts/components/post-detail-article.tsx`    | 9.30 | 8.74   | 10    |
| `app/features/contact/components/contact-page-content.tsx` | 9.09 | 8.81   | 9.68  |
| `app/routes/_public.pitanja-i-odgovori._index.tsx`         | 9.15 | 9.04   | 10    |
| `app/components/ui/carousel.tsx`                           | 9.68 | 9.38   | 10    |
| `app/platform/view-transitions/navigation-progress.tsx`    | 9.66 | 9.63   | 10    |

`scripts/storybook/visual-review.ts` also rose from 8.20 to 9.84. The new files that
CodeScene flagged score at least 9.28. No file scores below its base.

## Recovery

Review or revert each UI group with its tests. The changes require no data rollback.
