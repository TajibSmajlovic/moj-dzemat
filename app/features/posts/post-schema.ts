import { z } from "zod";

import { isBareTitleStart } from "#app/features/posts/admin/post-templates";
import { MAX_EVENTS_PER_POST } from "#app/features/posts/post-event";
import { PostEventSchema } from "#app/features/posts/post-event-schema";
import { HIGHLIGHT_KINDS } from "#app/features/posts/post-highlight";
import { MAX_SLUG_LENGTH, SLUG_SOURCES } from "#app/features/posts/post-slug";
import { POST_TYPES } from "#app/features/posts/post-type";
import { EndDateSchema } from "#app/lib/end-date";
import { requiredString } from "#app/lib/form-schema";

export const MAX_IMAGES_PER_POST = 3;
export const MAX_TITLE_LENGTH = 200;
export const MAX_IMAGE_ALT_TEXT_LENGTH = 160;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
   Browsers post HTML checkboxes as `"on"` when checked and omit the
   field when unchecked, so we build a tiny shim that accepts either
   shape and falls through to `false` otherwise.
 */
const checkbox = z
  .literal("on")
  .optional()
  .transform((value) => value === "on");

/**
   Post write schema. Used in both the create and update actions (server
   side) and in Conform's client-side onValidate so the same error
   messages light up in either place. `publishedAt` is intentionally
   server-managed: the DB initializes it on create, and publishing a draft
   refreshes it to the actual publication time.

   `slugSource` is `title` while a new post's slug follows its title. The
   server then derives the slug itself (see `createOrUpdatePostFromForm`),
   so the form also works without JavaScript.

   `featuredUntil` and `pinnedUntil` are required while their highlight is on.
   In the result, `null` means no limit.
 */
export const PostFormSchema = z
  .object({
    title: requiredString("Naslov je obavezan.")
      .min(3, "Naslov mora imati najmanje 3 znaka.")
      .max(MAX_TITLE_LENGTH, "Naslov može imati najviše 200 znakova."),
    slug: requiredString("Dio URL-a je obavezan.")
      .min(3, "Dio URL-a mora imati najmanje 3 znaka.")
      .max(MAX_SLUG_LENGTH, "Dio URL-a može imati najviše 80 znakova.")
      .regex(SLUG_RE, "Koristite samo mala slova, brojeve i crtice."),
    slugSource: z.enum(SLUG_SOURCES).default("manual"),
    type: z.enum(POST_TYPES, { error: "Odaberite vrstu objave." }),
    body: requiredString("Tekst je obavezan.")
      .min(1, "Tekst je obavezan.")
      .max(50_000, "Tekst može imati najviše 50.000 znakova."),
    events: z
      .array(PostEventSchema)
      .max(MAX_EVENTS_PER_POST, `Možete dodati najviše ${MAX_EVENTS_PER_POST} termina.`)
      .default([]),
    publish: checkbox,
    notifyOnPublish: checkbox,
    featured: checkbox,
    featuredUntil: EndDateSchema.optional(),
    pinned: checkbox,
    pinnedUntil: EndDateSchema.optional(),
  })
  .superRefine(({ type, title, ...highlights }, context) => {
    if (isBareTitleStart(type, title)) {
      context.addIssue({ code: "custom", path: ["title"], message: "Dopunite naslov." });
    }

    for (const kind of HIGHLIGHT_KINDS) {
      if (highlights[kind] && highlights[`${kind}Until`] === undefined) {
        context.addIssue({
          code: "custom",
          path: [`${kind}Until`],
          message: "Odaberite posljednji dan.",
        });
      }
    }
  })
  .transform(({ featuredUntil = null, pinnedUntil = null, ...post }) => ({
    ...post,
    // A highlight that is off keeps no last day.
    featuredUntil: post.featured ? featuredUntil : null,
    pinnedUntil: post.pinned ? pinnedUntil : null,
  }));

export type PostFormInput = z.input<typeof PostFormSchema>;
export type PostFormOutput = z.output<typeof PostFormSchema>;

/** Turns on one highlight from the post list. */
export const HighlightFormSchema = z.object({ lastDay: EndDateSchema });
