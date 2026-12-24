import { z } from "zod";

import { isBareTitleStart } from "#app/features/posts/admin/post-templates";
import { PostEventSchema } from "#app/features/posts/post-event-schema";
import { HIGHLIGHT_KINDS } from "#app/features/posts/post-highlight";
import { SLUG_SOURCES } from "#app/features/posts/post-slug";
import { POST_TYPE_DATES, POST_TYPES, type PostTypeValue } from "#app/features/posts/post-type";
import { NewSignupsSchema } from "#app/features/posts/signups/signup-settings-schema";
import { EndDateSchema } from "#app/lib/end-date";
import { checkbox, optionalText, requiredString } from "#app/lib/form-schema";
import { MAX_SLUG_LENGTH } from "#app/lib/slugify";

export const MAX_IMAGES_PER_POST = 3;
export const MAX_TITLE_LENGTH = 200;
const PROJECT_ID_MAX = 128;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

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
    events: z.array(PostEventSchema).default([]),
    /** Only a new event submits it. Later the event page changes the sign-ups. */
    signups: NewSignupsSchema.nullable().default(null),
    publish: checkbox,
    notifyOnPublish: checkbox,
    featured: checkbox,
    featuredUntil: EndDateSchema.optional(),
    pinned: checkbox,
    pinnedUntil: EndDateSchema.optional(),
    /** Empty when the post does not belong to a project. */
    projectId: optionalText(PROJECT_ID_MAX, "Odabrani projekat nije ispravan."),
  })
  .superRefine(({ type, title, events, publish, ...highlights }, context) => {
    const dates = datesRefusal({ type, count: events.length, publish });

    if (dates) context.addIssue({ code: "custom", path: ["events"], message: dates });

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

/**
   Why a post of this type cannot have this many dates. A date that the type
   does not allow is never dropped quietly: the editor removes it or changes the type.
 */
function datesRefusal({
  type,
  count,
  publish,
}: {
  type: PostTypeValue;
  count: number;
  publish: boolean;
}): string | null {
  const { most, required } = POST_TYPE_DATES[type];

  if (count === 0) return required && publish ? UNDATED_EVENT_MESSAGE : null;
  if (count <= most) return null;
  if (most === 0) return "Uklonite termin ili odaberite vrstu „Događaj“.";

  return most === 1
    ? "Smrtovnica može imati samo termin dženaze."
    : `Možete dodati najviše ${most} termina.`;
}

export const UNDATED_EVENT_MESSAGE = "Događaj bez datuma ne može biti objavljen. Upišite datum.";

export type PostFormInput = z.input<typeof PostFormSchema>;
export type PostFormOutput = z.output<typeof PostFormSchema>;

/** Turns on one highlight from the post list. */
export const HighlightFormSchema = z.object({ lastDay: EndDateSchema });
