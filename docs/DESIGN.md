# Design

Moj Džemat uses a warm, institutional visual language that should feel familiar,
calm, and trustworthy. Content is the focus. Decoration supports hierarchy but
must not compete with the information people came to read.

## Visual identity

- Emerald is the primary action and institutional color.
- Gold is a restrained secondary accent, not a competing primary action.
- Cream backgrounds keep public pages warm and readable.
- Dark mode keeps the same emerald, gold, and warm-neutral identity.
- Lora is the display face for headings. Inter is the body and interface face.

The authoritative color, radius, shadow, gradient, and font tokens live in
[`app/styles/tailwind.css`](../app/styles/tailwind.css). Use semantic tokens such
as `primary`, `secondary`, `muted`, `card`, and `destructive`. Do not introduce
one-off colors when an existing token communicates the same meaning.

## Interaction principles

- Design mobile-first. Primary actions must remain reachable without relying on
  hover, wide tables, or desktop-only sidebars.
- Keep public reading paths visually quieter than editing paths.
- Use explicit labels and status text. Color and icons may reinforce meaning but
  must not carry it alone.
- Preserve a clear loading, success, empty, validation, not-found, and failure
  state for every user-visible workflow.
- Prefer progressive enhancement. Sharing, Web Push, PWA storage, view
  transitions, and animation must not block core navigation or reading.
- Respect reduced-motion preferences. Motion should explain continuity, not
  delay a task or hide state changes.

## Composition

- Public content uses the shared page container and readable line lengths.
- Cards use modest borders, radii, and shadows to group content without making
  every item look equally important.
- Admin screens favor predictable forms, tables or lists, and confirmation for
  destructive actions.
- Reuse primitives from `app/components/ui/`, form building blocks from
  `app/components/forms/`, and layout components from `app/components/layout/`.

The implementation map and component rules live in
[FRONTEND.md](FRONTEND.md).

## Every element earns its place

UI slop is decoration and filler that a generator adds by default. The result looks
finished and says nothing. For each element, name what a visitor or an editor learns or
does with it. Delete the ones without an answer.

- **Spacing first, card second.** Whitespace and one heading group content. A card holds a
  list of rows, a form, or an item that opens as a whole. Inside a card, separate rows
  with dividers; a tinted box is only for a group of fields that belong together.
- **One heading says what a section is.** It starts with the section's own name, in
  sentence case. A line of text below it adds a fact, such as who sees the list and in
  what order. The homepage uses `SectionHeader`.
- **A badge marks the exception.** The usual state is quiet text or nothing: a published
  post shows `VisibilityNote`, a hidden one a badge. State that a tab, a column or a
  heading already gives is not repeated on the row.
- **One filled button per section** is the main action. The others are `outline` or
  `ghost`. The main action stands last, on the right.
- **Actions stay with what they change.** The buttons of a form, deletion included, are
  in its `FormActions`: `RemoveButton` on the left, cancel and save on the right. The
  buttons of a list are in the row of its heading.
- **Buttons with text use `rounded-md`.** Full rounding is for filters, badges,
  avatars, icon buttons and the navigation bars.
- **Layouts hold with uneven content.** One contact has a name and a number, the next one
  six lines of members. Rows with a label column stay aligned; equal columns of cards leave
  holes. Try every list with one item, with a missing field and with a long one.
- **Icons identify an action or a kind of content.** They stand bare beside the text;
  a tinted tile is for the shared `ChoiceCard`, `EmptyState` and confirmation dialog.
  Gradients, blurred shapes, large faded numbers, side stripes and decorative dots carry no
  meaning, so the page goes without them.

## Corners

Corners inside corners are concentric: **inner radius = outer radius − the gap between the
two edges**, with the border counted in the gap. Equal radii at a small gap look wrong,
because the space grows in the corner. From a gap as large as the outer radius on, the
corners no longer relate, and the inner element uses the size of its role.

| Role                                                   | Class         | Size  |
| ------------------------------------------------------ | ------------- | ----- |
| Menu item, toolbar button                              | `rounded-sm`  | 6 px  |
| Button, field, thumbnail or date tile inside a card    | `rounded-md`  | 8 px  |
| Tinted or bordered group inside a card                 | `rounded-lg`  | 10 px |
| Menu and popover around `rounded-sm` items             | `rounded-xl`  | 12 px |
| Card, panel, dialog, large photo: anything on the page | `rounded-2xl` | 16 px |

- A child that touches the edge of its card has no radius of its own. The card clips it
  with `overflow-clip`.
- When the card cannot clip, because a badge hangs over its edge, the child uses
  `rounded-[calc(var(--radius-2xl)-1px)]`, where 1 px is the border.
- For another gap, compute the radius the same way instead of picking the nearest class.

## Accessibility baseline

- Keep the document language `bs-BA` and write visible copy in natural Bosnian.
- Use semantic landmarks, headings, labels, and native controls before ARIA.
- Every interactive element must be keyboard reachable with a visible focus
  state and an understandable accessible name.
- Maintain contrast in light and dark themes and test states such as muted,
  disabled, destructive, and selected.
- Preserve touch-friendly targets and avoid horizontal page scrolling.
- Announce meaningful validation and action feedback, not decorative changes.

## Visual change validation

Before finishing, look at the whole screen once more and answer these. A "no" is a fix, not
a note:

1. Does every card, badge, icon and sentence pass [the test above](#every-element-earns-its-place)?
2. Do headings, text and buttons share the same left and right edges on desktop?
3. Is there one main action, and does each button stand with what it changes?
4. Is every corner inside another one [concentric](#corners)?
5. Is the screen still tidy with one record, with missing fields and with long text?

For a visible change, run the closest Playwright path and inspect at least one
mobile, one tablet and one desktop viewport. Check controls at 820 px. Check
light and dark themes when colors or tokens change. Check keyboard focus and
reduced motion when interaction or animation changes. Use `npm run test:pwa` for
PWA-specific presentation and offline behavior.
