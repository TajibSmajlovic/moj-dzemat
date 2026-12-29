# Frontend

The frontend is a React 19 application rendered by React Router 8 on the server
and hydrated in the browser. Route modules coordinate requests and compose
features. Reusable behavior belongs to the feature, platform, or shared layer
that owns it.

## Ownership and data flow

1. A route loader or action receives the request and validates the boundary.
2. Feature server modules apply domain rules and read or write through Prisma.
3. The route returns serializable data and composes feature or shared
   components.
4. Browser-only capabilities enhance the rendered result after hydration.

Keep route modules focused on request coordination, metadata, redirects, and
page composition. Keep product behavior in `app/features/<domain>/`. Shared UI
must not acquire hidden feature ownership. The enforceable dependency rules are
in [architecture boundaries](architecture/boundaries.md).

## UI system

- Tailwind CSS v4 utilities consume semantic project tokens defined in
  [`app/styles/tailwind.css`](../app/styles/tailwind.css).
- Reusable primitives live in `app/components/ui/`. Dialogs and sheets use Radix;
  the accordion uses native `details` and `summary` elements.
- Use the shared part before writing another: `EmptyState`, `FilterLink`,
  `EditorSheet` for the side panel of an admin form, `ImageDropzone` with
  `useAddedImages` for photos, `RichText` for text from the editor, `useSavedOrder`
  with `MoveButtons` for rows editors reorder, `Alert` for a notice inside a page,
  `ShowMore` for the rest of a long section, `SectionHeader` with `SectionLink` for a
  section of the homepage, `RemoveButton` for deleting the record a form edits, and
  `ExceptionBadge` for a row that differs from the rest.
- Form field and action composition lives in `app/components/forms/`.
- Messages appear at the bottom left and never cover the next button. Where the admin menu
  stands open, they fit beside the form. On smaller screens they stand above what holds the bottom:
  `FormActions` shares the space it takes as `--form-actions` and the public navigation bar as
  `--public-bar`. Add another bar at the bottom to `--message-bars` in `tailwind.css`.
- Public and admin shell composition lives in `app/components/layout/`.
- `cn()` in `app/lib/cn.ts` is the standard class-composition helper.

Extend an existing primitive when the interaction meaning is shared. Keep a
component inside its feature when its labels, data, or behavior are
domain-specific.

## Forms and mutations

- Use Conform with Zod for user-facing forms and repeat validation on the
  server.
- Use the existing field, password, select, form-action, honeypot, intent, and
  toast patterns before creating another form abstraction.
- Show a field's error through `FieldFrame`, and leave 20px (`space-y-5` or `gap-5`)
  between fields. The error uses that space, so nothing moves and no click misses its
  button. A field with no label of its own uses `FieldError`. A hint made from the value
  also has a text for an empty one. Set `shouldRevalidate: "onInput"`, so the error goes
  away once the value is right.
- Conform focuses only native inputs after a refused save. A form with a rich editor or
  event dates calls `focusFirstError()` from `app/components/forms/focus-first-error.ts`,
  and the element that takes the focus has the field's `id`.
- On focus, a field thickens its own border to 2px. The ring with a gap is for buttons
  and links, because below a field it would cover the error.
- Give every text field or select with a `value` prop the ref from `useEarlyEdit()`
  in `app/components/forms/use-early-edit.ts`, or React discards what a person
  entered before hydration; `defaultValue` keeps it. A select with a `value` prop takes
  the choice in `onInput`. Before `onChange`, Conform may redraw the old value over it.
- Use the shared `Checkbox` for every checkbox, and `CheckboxField` for an
  option that needs an explanation or its own errors. Native checkbox inputs
  do not follow the theme. The public sign-up form is the exception: its
  checkbox works before the page has loaded.
- A component that gets a Conform field as a prop reads it with `useOwnField()` from
  `app/components/forms/use-own-field.ts`, and its form has a `FormProvider`. Otherwise
  its error may never show after someone types while the page is drawing.
- Give a form with a separate publish button `usePublishAttempt()` from
  `app/components/forms/use-publish-attempt.ts`, or the errors of a refused
  publication disappear on the next keystroke. Put each publishing rule on its
  own field, because Zod skips a rule for the whole form while a field is invalid.
- Give an edit form a `key` made only of the saved values it edits. Another action on
  the page or another editor then refreshes the data without taking away unsaved text.
  Cover it with a browser test such as "keep unsaved text" in `tests/e2e/projects.spec.ts`.
- Return field-level errors for correctable input and explicit route failures
  for missing or unauthorized resources.
- Protect destructive and state-changing admin actions with the existing intent
  and confirmation patterns.

## Navigation and motion

Public section navigation and theme changes use the capabilities in
`app/platform/view-transitions/`. Features provide data or links to the platform
API and do not reach into another feature to coordinate a transition. Section
navigation animates through React's `<ViewTransition>`; React Router's
deprecated `viewTransition` options and `useViewTransitionState()` are not used.

Post and project cards use React Router's `prefetch="viewport"` to prepare
visible destinations. The route loader still supplies the current content.
Keep the main photo eager so React can decode it within its transition time
limit. Other gallery photos stay lazy.

Public links show press feedback, and the pressed link is marked busy until its page
opens. Several links can lead to the same page, such as the logo and "Početna", so the
state belongs to the pressed link and not to the destination.
Tapping the same link again keeps the request in flight. A different link
lets the router interrupt it. The header shows progress after 180 ms and
keeps it visible for at least 400 ms without delaying the destination.

`MovingPhoto` moves the photo of a post or a project between its card and the top
of its page. Two lists that show the same photo change as whole pages. So does a
card that shows only a narrow photo, as a portrait obituary or a low project row
does, because it would visibly stretch. The moving photo is drawn above the page,
so anything that lies on it, such as the badges on a card, needs its own snapshot
named with `photoOverlayName()`.

All animation must respect the OS reduced-motion preference. The global motion
policy is configured in `app/root.tsx`, while CSS fallbacks and transition
timings live in `app/styles/view-transitions.css`.

Content entrance animations use `useEntranceMotion()` from `app/lib/motion.ts`.
It keeps server HTML visible through hydration and permits entrances on later
client mounts. Do not apply a hidden initial animation state directly to reading
content or forms. Animations for browser-only interactions, such as opening the
media lightbox, can still define their own initial state.

## Rendering, SEO, and offline behavior

- Essential pages and metadata render on the server.
- Public reading content and authentication forms remain visible before
  JavaScript runs. Q&A disclosures and ordinary content links work in server HTML.
  The links in the bottom bar work before hydration. The admin menu,
  question-submission sheet, sharing, theme toggle, media
  lightbox, and featured carousel controls require JavaScript.
- Public index and detail routes own canonical URLs, social metadata, and
  structured data appropriate to their content.
- Admin and authentication pages remain out of search indexing.
- The normal service worker does not cache SSR or admin pages. Saved public post
  snapshots follow the stricter data boundary in
  [the PWA guide](design-docs/pwa-runtime-and-recovery.md#runtime-and-offline-data-boundaries).

## Responsive and accessibility rules

- Keep the active announcement above the public header while scrolling. On
  narrow screens keep four links in the bottom bar, five while a project is
  published, and the admin link beside the theme control. Hide the bar when a dialog is open.
  On an iPhone the bar touches the bottom edge, because Safari floats its address there.
- Capture editor defaults after Radix form controls attach. Check both client
  navigation and direct entry when testing unsaved changes.
- Start with the narrow viewport, then add `sm` and `lg` adaptations when the
  content benefits.
- Avoid fixed widths for primary content and avoid page-level horizontal scroll.
- The page reaches every edge of a phone screen. Keep anything fixed to an edge
  clear of the notch and the system buttons with `env(safe-area-inset-*)`.
- Use semantic HTML and existing accessible primitives for dialogs, sheets,
  accordions, tables, and alerts.
- Keep visible focus, readable line lengths, text zoom, touch targets, and light
  and dark contrast intact.
- Do not use an icon, color, animation, or toast as the only explanation of an
  important state.

The visual intent and review checklist live in [DESIGN.md](DESIGN.md).

## Verification

[Choose tests](development/testing.md#choosing-tests) by what the change can break. Run
`npm run architecture:check` after dependency changes. The testing guide also says when
to run the [full verification](development/testing.md#full-verification).

`tests/e2e/server-rendering.spec.ts` checks mobile and desktop reading with
JavaScript disabled and scripts delayed, including preservation of an opened Q&A
answer during hydration. Use opacity checks through content ancestors as well as
visibility assertions; Playwright considers zero-opacity elements visible.
`tests/e2e/kontakt.spec.ts` also checks populated contact and payment sections
without JavaScript.

## Component stories

The public catalogue lives at `/storybook/` in production and on port 6006 via
`npm run storybook` locally. It reuses the app CSS, bundled fonts and components.
The preview supplies a memory router and narrowly mocked browser effects, so
examples do not depend on app credentials or change real settings.

New reusable UI and meaningful states should gain a story. Follow the
[authoring guide](../stories/README.md) and update the
[coverage matrix](../stories/coverage.md). Use `FieldFrame` through the shared
field wrappers to preserve labels and external descriptions. Keep status labels
in their features and use `Badge` for shared pill presentation.

`npm run test:storybook` runs interaction and accessibility checks in both
light and dark themes. Production URL, header, asset and worker behavior is
covered by `npm run test:pwa`; both are part of `npm run agent:verify`.
