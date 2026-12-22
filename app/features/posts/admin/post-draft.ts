import type { ImageText, ImageTextLine } from "#app/features/posts/admin/image-text-reader";
import {
  obituaryImageDescription,
  obituaryTitle,
  type ObituaryName,
} from "#app/features/posts/admin/obituary-name";
import {
  isBareTitleStart,
  templateValues,
  type TemplateContext,
} from "#app/features/posts/admin/post-templates";
import { MAX_TITLE_LENGTH } from "#app/features/posts/post-schema";
import { slugFromTitle, type SlugSource } from "#app/features/posts/post-slug";
import type { PostTypeValue } from "#app/features/posts/post-type";
import { bodyAsHtml, plainTextToHtml } from "#app/lib/plain-text-html";
import { MAX_IMAGE_ALT_TEXT_LENGTH } from "#app/lib/upload-limits";

/**
   The post form's editable values and where each one came from. Templates
   and photo reading fill a value only while the editor has not changed it;
   "changed" comes from input events, never from comparing strings, because
   the rich editor rewrites HTML it was given.
 */

/** `image`: read from a photo and shown as "Sa slike – provjeri" until the editor edits it. */
type FieldOrigin = "template" | "image" | "editor";

type Prefilled<T> = { value: T; origin: FieldOrigin };

export type NewImage = {
  key: string;
  file: File;
  previewUrl: string;
  description: Prefilled<string>;
};

export type PostDraft = {
  type: PostTypeValue;
  title: Prefilled<string>;
  /** The editor's own slug; used only while `slugSource` is `manual`. */
  manualSlug: string;
  slugSource: SlugSource;
  body: Prefilled<string>;
  publish: Prefilled<boolean>;
  notify: Prefilled<boolean>;
  projectId: string | null;
  newImages: NewImage[];
};

export type PostDraftAction =
  | { kind: "type-changed"; type: PostTypeValue; context: TemplateContext }
  | { kind: "project-changed"; projectId: string | null; context: TemplateContext }
  | { kind: "title-edited"; value: string }
  | { kind: "slug-edited"; value: string }
  | { kind: "slug-follows-title" }
  | { kind: "body-edited"; value: string }
  | { kind: "flag-edited"; flag: "publish" | "notify"; value: boolean }
  | { kind: "images-added"; images: NewImage[] }
  | { kind: "image-removed"; key: string }
  | { kind: "image-description-edited"; key: string; value: string }
  | { kind: "obituary-read"; imageKey: string; name: ObituaryName }
  | { kind: "text-transcribed"; text: ImageText };

type SavedValues = {
  type: PostTypeValue;
  title: string;
  slug: string;
  body: string;
  published: boolean;
  notifyOnPublish: boolean;
  projectId: string | null;
};

export function newPostDraft(
  type: PostTypeValue,
  context: TemplateContext,
  projectId: string | null = null,
): PostDraft {
  const values = templateValues(type, contextFor(projectId, context));

  return {
    type,
    title: { value: values.title, origin: "template" },
    manualSlug: "",
    slugSource: "title",
    body: { value: values.body, origin: "template" },
    publish: { value: values.publish, origin: "template" },
    notify: { value: values.notify, origin: "template" },
    projectId,
    newImages: [],
  };
}

/** A saved post's values all belong to the editor, so nothing refills them. */
export function savedPostDraft(post: SavedValues): PostDraft {
  return {
    type: post.type,
    title: { value: post.title, origin: "editor" },
    manualSlug: post.slug,
    slugSource: "manual",
    // Text read from a photo is appended as HTML, so the body must be HTML too.
    body: { value: bodyAsHtml(post.body), origin: "editor" },
    publish: { value: post.published, origin: "editor" },
    notify: { value: post.notifyOnPublish, origin: "editor" },
    projectId: post.projectId,
    newImages: [],
  };
}

export function draftSlug(draft: PostDraft): string {
  return draft.slugSource === "title" ? slugFromTitle(draft.title.value) : draft.manualSlug;
}

export function postDraftReducer(draft: PostDraft, action: PostDraftAction): PostDraft {
  switch (action.kind) {
    case "type-changed": {
      return changeType(draft, action.type, action.context);
    }
    case "project-changed": {
      return changeProject(draft, action.projectId, action.context);
    }
    case "title-edited": {
      return { ...draft, title: edited(action.value) };
    }
    case "slug-edited": {
      return { ...draft, manualSlug: action.value, slugSource: "manual" };
    }
    case "slug-follows-title": {
      return { ...draft, slugSource: "title" };
    }
    case "body-edited": {
      return { ...draft, body: edited(action.value) };
    }
    case "flag-edited": {
      return { ...draft, [action.flag]: edited(action.value) };
    }
    case "images-added": {
      return { ...draft, newImages: [...draft.newImages, ...action.images] };
    }
    case "image-removed": {
      return {
        ...draft,
        newImages: draft.newImages.filter((image) => image.key !== action.key),
      };
    }
    case "image-description-edited": {
      return updateImage(draft, action.key, () => ({ description: edited(action.value) }));
    }
    case "obituary-read": {
      return fillFromObituary(draft, action.imageKey, action.name);
    }
    case "text-transcribed": {
      return fillFromText(draft, action.text);
    }
  }
}

function edited<T>(value: T): Prefilled<T> {
  return { value, origin: "editor" };
}

/** A sergija for a project shows the project's current payment details, so none are typed in. */
function contextFor(projectId: string | null, context: TemplateContext): TemplateContext {
  return projectId ? { ...context, bankDetails: null } : context;
}

function changeProject(
  draft: PostDraft,
  projectId: string | null,
  context: TemplateContext,
): PostDraft {
  const values = templateValues(draft.type, contextFor(projectId, context));

  return {
    ...draft,
    projectId,
    body:
      draft.body.origin === "template" ? { value: values.body, origin: "template" } : draft.body,
  };
}

function changeType(draft: PostDraft, type: PostTypeValue, context: TemplateContext): PostDraft {
  const values = templateValues(type, contextFor(draft.projectId, context));

  return {
    ...draft,
    type,
    title: templateOr(draft.title, values.title, isBlankTitle(draft.type, draft.title.value)),
    body: templateOr(draft.body, values.body, isBlankHtml(draft.body.value)),
    publish: templateOr(draft.publish, values.publish, false),
    notify: templateOr(draft.notify, values.notify, false),
  };
}

/** Only values the previous template put there give way; read and typed values stay. */
function templateOr<T>(field: Prefilled<T>, value: T, blank: boolean): Prefilled<T> {
  return blank || field.origin === "template" ? { value, origin: "template" } : field;
}

function fillFromObituary(draft: PostDraft, imageKey: string, name: ObituaryName): PostDraft {
  // A result for a photo that is no longer the first image is stale.
  if (draft.newImages[0]?.key !== imageKey) return draft;

  const withTitle = canFill(draft.title, isBlankTitle(draft.type, draft.title.value))
    ? { ...draft, title: fromImage(obituaryTitle(name)) }
    : draft;

  return updateImage(withTitle, imageKey, (image) =>
    canFill(image.description, image.description.value.trim() === "")
      ? {
          description: fromImage(
            obituaryImageDescription(name).slice(0, MAX_IMAGE_ALT_TEXT_LENGTH),
          ),
        }
      : {},
  );
}

function fillFromText(draft: PostDraft, text: ImageText): PostDraft {
  const paragraphs = plainTextToHtml(text.text);

  if (!paragraphs) return draft;

  const body = isBlankHtml(draft.body.value) ? paragraphs : `${draft.body.value}${paragraphs}`;
  const suggestion = titleSuggestion(text);
  const title = suggestion && draft.title.value.trim() === "" ? fromImage(suggestion) : draft.title;

  return { ...draft, title, body: { value: body, origin: "image" } };
}

function canFill(field: Prefilled<string>, blank: boolean): boolean {
  return field.origin !== "editor" || blank;
}

function fromImage(value: string): Prefilled<string> {
  return { value, origin: "image" };
}

function updateImage(
  draft: PostDraft,
  key: string,
  change: (image: NewImage) => Partial<NewImage>,
): PostDraft {
  return {
    ...draft,
    newImages: draft.newImages.map((image) =>
      image.key === key ? { ...image, ...change(image) } : image,
    ),
  };
}

function isBlankTitle(type: PostTypeValue, title: string): boolean {
  return title.trim() === "" || isBareTitleStart(type, title);
}

/** The rich editor's empty value is `<p></p>`. */
function isBlankHtml(html: string): boolean {
  return html.replaceAll(/<[^>]*>/g, "").trim() === "";
}

const MIN_TITLE_LETTERS = 3;

/** The tallest line on a poster is usually its heading. */
function titleSuggestion({ lines }: ImageText): string | null {
  let tallest: ImageTextLine | null = null;

  for (const line of lines) {
    const letters = line.text.match(/\p{L}/gu)?.length ?? 0;

    if (letters >= MIN_TITLE_LETTERS && line.height > (tallest?.height ?? 0)) tallest = line;
  }

  return tallest
    ? toSentenceCase(tallest.text.replaceAll(/\s+/g, " ").trim()).slice(0, MAX_TITLE_LENGTH)
    : null;
}

function toSentenceCase(text: string): string {
  if (text !== text.toLocaleUpperCase("bs-BA")) return text;

  const lower = text.toLocaleLowerCase("bs-BA");

  return lower.charAt(0).toLocaleUpperCase("bs-BA") + lower.slice(1);
}
