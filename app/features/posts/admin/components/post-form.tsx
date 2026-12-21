import { useEffect, useReducer, useRef, useState, type Dispatch, type ReactNode } from "react";
import { Link, useFetcher } from "react-router";

import {
  getFormProps,
  getInputProps,
  getSelectProps,
  useForm,
  type SubmissionResult,
  type FieldMetadata,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { Bell, Eye, Pin, Play, Plus, ScanText, Star, Trash2 } from "lucide-react";

import { EditorForm } from "#app/components/forms/editor-form";
import { FieldFrame } from "#app/components/forms/field-frame";
import { FormActions } from "#app/components/forms/form-actions";
import { SelectField } from "#app/components/forms/select-field";
import { Alert, AlertDescription } from "#app/components/ui/alert";
import { Button } from "#app/components/ui/button";
import { Checkbox } from "#app/components/ui/checkbox";
import { ConfirmAction } from "#app/components/ui/confirm-action";
import { Input } from "#app/components/ui/input";
import { Label } from "#app/components/ui/label";
import { useFetcherToast } from "#app/components/ui/sonner";
import { Textarea } from "#app/components/ui/textarea";
import { FromImageNote } from "#app/features/posts/admin/components/from-image-note";
import { NewImagesSection } from "#app/features/posts/admin/components/new-images-section";
import { RichEditor } from "#app/features/posts/admin/components/rich-editor";
import { checkNewImages } from "#app/features/posts/admin/new-image-checks";
import { readObituaryName } from "#app/features/posts/admin/obituary-name";
import {
  draftSlug,
  newPostDraft,
  postDraftReducer,
  savedPostDraft,
  type NewImage,
  type PostDraft,
  type PostDraftAction,
} from "#app/features/posts/admin/post-draft";
import { PostAdminIntents } from "#app/features/posts/admin/post-intents";
import { POST_TEMPLATES, type TemplateContext } from "#app/features/posts/admin/post-templates";
import {
  readingStatusText,
  useImageReaderEngine,
  useImageReading,
  type ReadingState,
} from "#app/features/posts/admin/use-image-reading";
import { adminPostPreviewHref, postHref, postImageHref } from "#app/features/posts/post-routes";
import {
  MAX_IMAGES_PER_POST,
  MAX_IMAGE_ALT_TEXT_LENGTH,
  MAX_TITLE_LENGTH,
  PostFormSchema,
} from "#app/features/posts/post-schema";
import { MAX_SLUG_LENGTH } from "#app/features/posts/post-slug";
import type { PostStatusValue } from "#app/features/posts/post-status";
import {
  POST_TYPES,
  POST_TYPE_LABEL,
  isPostType,
  type PostTypeValue,
} from "#app/features/posts/post-type";
import {
  MAX_VIDEOS_PER_POST,
  parseYouTubeUrl,
  youtubeThumbnailUrl,
} from "#app/features/posts/post-video";
import { cn } from "#app/lib/cn";
import { IntentInput } from "#app/lib/intent";

type PostFormImage = { id: string; altText: string | null };
type PostFormVideo = { id: string; url: string; providerId: string };

type SavedPost = {
  id: string;
  title: string;
  slug: string;
  type: string;
  body: string;
  status: PostStatusValue;
  createdAt: Date;
  featured: boolean;
  pinned: boolean;
  notifyOnPublish: boolean;
  images: PostFormImage[];
  videos?: PostFormVideo[];
};

type PostFormProps = {
  lastResult?: SubmissionResult<string[]> | null;
  submitting?: boolean;
  /** When set, 'Odustani' navigates here (post list). */
  cancelTo?: string;
  webPushEnabled: boolean;
  notificationDecisionRecorded?: boolean;
  /** Lets the page header follow the type select. */
  onTypeChange?: (type: PostTypeValue) => void;
} & (
  | {
      /** Edit mode: saved values prefill, the intent is `update`, saved images can be deleted. */
      post: SavedPost;
      newPost?: never;
    }
  | {
      /** Create mode: the form starts from this type's template. */
      newPost: { type: PostTypeValue; templateContext: TemplateContext };
      post?: never;
    }
);

type DraftDispatch = Dispatch<PostDraftAction>;
type PostFields = ReturnType<typeof usePostForm>[1];

/**
   Multipart admin form for create/update on `/admin/objave/nova` and
   `/admin/objave/:id`. New files ride in `images`; per-image deletes
   use `useFetcher` so they do not reset the rest of the form.
 */
export function PostForm({
  post,
  newPost,
  lastResult,
  submitting,
  cancelTo,
  webPushEnabled,
  notificationDecisionRecorded = false,
  onTypeChange,
}: PostFormProps) {
  const isEdit = post !== undefined;
  const templateContext = newPost?.templateContext ?? { bankDetails: null, webPushEnabled };
  const [draft, dispatch] = useReducer(postDraftReducer, undefined, () =>
    post ? savedPostDraftOf(post) : newPostDraft(newPost.type, newPost.templateContext),
  );
  const [form, fields] = usePostForm(post, lastResult);
  const images = useNewImages({
    draft,
    dispatch,
    isEdit,
    savedCount: post?.images.length ?? 0,
    savedImages:
      post && post.images.length > 0 ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13.5rem),1fr))] gap-3">
          {post.images.map((image) => (
            <ExistingImage key={image.id} postId={post.id} image={image} />
          ))}
        </ul>
      ) : null,
  });

  const changeType = (type: PostTypeValue) => {
    dispatch({ kind: "type-changed", type, context: templateContext });
    images.typeChanged(type);
    onTypeChange?.(type);
  };

  return (
    <EditorForm
      method="post"
      {...getFormProps(form)}
      trackField={(name, value) => {
        if (name === "videoUrl") return typeof value === "string" && value.trim() !== "";
        if (name === "slugSource") return false;

        // Deleting a saved image persists immediately, separately from the post.
        if (name.startsWith("imageAltText:")) {
          return post?.images.some((image) => name === `imageAltText:${image.id}`) ?? false;
        }

        return true;
      }}
      encType="multipart/form-data"
      className="@container flex flex-col"
    >
      <IntentInput intent={isEdit ? PostAdminIntents.Update : PostAdminIntents.Create} />
      {isEdit ? <input type="hidden" name="id" value={post.id} /> : null}
      {isEdit ? null : <input type="hidden" name="slugSource" value={draft.slugSource} />}

      <div className="flex-1 space-y-5 px-4 py-5 sm:px-6 sm:py-6">
        {form.errors?.length ? (
          <Alert variant="destructive">
            <AlertDescription>{form.errors[0]}</AlertDescription>
          </Alert>
        ) : null}

        <div
          className={cn(
            "grid min-w-0 grid-cols-1 items-start gap-6",
            images.obituaryLayout
              ? "@3xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
              : "@3xl:grid-cols-[minmax(0,1fr)_17rem]",
          )}
        >
          {images.obituaryLayout ? (
            <div className="@3xl:sticky @3xl:top-24">{images.section}</div>
          ) : null}

          <div className="min-w-0 space-y-5">
            <TitleField field={fields.title} draft={draft} dispatch={dispatch} />
            <SlugField field={fields.slug} draft={draft} dispatch={dispatch} isEdit={isEdit} />
            <TypeField field={fields.type} type={draft.type} onChange={changeType} />

            <PostBodyField field={fields.body} draft={draft} dispatch={dispatch} />

            {images.obituaryLayout ? null : images.section}
            <VideosSection videos={post?.videos} />
          </div>
          <section
            className={cn(
              "bg-muted/40 rounded-xl border p-4",
              images.obituaryLayout ? "@3xl:col-start-2" : "@3xl:sticky @3xl:top-24",
            )}
          >
            <h2 className="font-display mb-3 text-lg font-semibold">Postavke objave</h2>
            <PostFlags
              post={post}
              draft={draft}
              dispatch={dispatch}
              webPushEnabled={webPushEnabled}
              notificationDecisionRecorded={notificationDecisionRecorded}
            />
          </section>
        </div>
      </div>

      <PostFormActions
        notificationDecisionRecorded={notificationDecisionRecorded}
        post={post}
        draft={draft}
        webPushEnabled={webPushEnabled}
        cancelTo={cancelTo}
        submitting={submitting}
      />
    </EditorForm>
  );
}

function savedPostDraftOf(post: SavedPost): PostDraft {
  return savedPostDraft({
    type: isPostType(post.type) ? post.type : POST_TYPES[0],
    title: post.title,
    slug: post.slug,
    body: post.body,
    published: post.status === "published",
    notifyOnPublish: post.notifyOnPublish,
  });
}

function usePostForm(post: SavedPost | undefined, lastResult: PostFormProps["lastResult"]) {
  return useForm({
    id: "post-form",
    lastResult,
    defaultValue: post
      ? { title: post.title, slug: post.slug, type: post.type, body: post.body }
      : undefined,
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ form, formData }) {
      const submission = parseWithZod(formData, { schema: PostFormSchema });

      // Conform can focus native inputs, but the HTML field is hidden behind Tiptap.
      if (submission.status === "error" && Object.keys(submission.error ?? {})[0] === "body") {
        form.querySelector<HTMLElement>('[contenteditable="true"]')?.focus();
      }

      return submission;
    },
  });
}

/**
   New photos, their checks, and reading them. A new obituary reads its
   first photo as soon as it is added; other types offer transcription per
   photo. The obituary form shows its photo first, beside the fields on a
   laptop.
 */
function useNewImages({
  draft,
  dispatch,
  isEdit,
  savedCount,
  savedImages,
}: {
  draft: PostDraft;
  dispatch: DraftDispatch;
  isEdit: boolean;
  savedCount: number;
  savedImages: ReactNode;
}) {
  const [refusals, setRefusals] = useState<string[]>([]);
  const nextKeyRef = useRef(0);
  const obituaryReading = useImageReading();
  const transcription = useImageReading();
  const [transcribedKey, setTranscribedKey] = useState<string | null>(null);
  const readsObituary = (type: PostTypeValue) =>
    !isEdit && POST_TEMPLATES[type].imageReading === "obituary-name";
  const obituaryLayout = readsObituary(draft.type);

  useImageReaderEngine(obituaryLayout);
  useRevokePreviewsOnUnmount(draft.newImages);

  const readObituary = (image: NewImage | undefined) => {
    obituaryReading.read(image?.file, (text) => {
      const name = readObituaryName(text.text);

      if (name && image) dispatch({ kind: "obituary-read", imageKey: image.key, name });

      return name !== null;
    });
  };

  const add = (files: File[]) => {
    const checked = checkNewImages(files, {
      kept: draft.newImages.map((image) => image.file),
      slots: MAX_IMAGES_PER_POST - savedCount,
    });

    setRefusals(checked.refusals);

    const added = checked.accepted.map((file): NewImage => {
      nextKeyRef.current += 1;

      return {
        key: `new-image-${nextKeyRef.current}`,
        file,
        previewUrl: URL.createObjectURL(file),
        description: { value: "", origin: "template" },
      };
    });

    if (added.length === 0) return;

    dispatch({ kind: "images-added", images: added });
    if (obituaryLayout && draft.newImages.length === 0) readObituary(added[0]);
  };

  const remove = (key: string) => {
    const index = draft.newImages.findIndex((image) => image.key === key);
    const image = draft.newImages[index];

    if (!image) return;

    URL.revokeObjectURL(image.previewUrl);
    setRefusals([]);
    dispatch({ kind: "image-removed", key });
    if (obituaryLayout && index === 0) readObituary(draft.newImages[1]);
  };

  const typeChanged = (type: PostTypeValue) => {
    if (readsObituary(type) === obituaryLayout) return;

    // A photo added before switching to an obituary is its poster; leaving stops the reading.
    readObituary(readsObituary(type) ? draft.newImages[0] : undefined);
  };

  const transcribe = (image: NewImage) => {
    setTranscribedKey(image.key);
    transcription.read(image.file, (text) => {
      dispatch({ kind: "text-transcribed", text });

      return text.text.trim().length > 0;
    });
  };

  const section = (
    <NewImagesSection
      variant={obituaryLayout ? "obituary" : "standard"}
      newImages={draft.newImages}
      savedImages={savedImages}
      savedCount={savedCount}
      refusals={refusals}
      status={
        obituaryLayout ? readingStatusText(obituaryReading.state, OBITUARY_READING_MESSAGES) : null
      }
      onAdd={add}
      onRemove={remove}
      onDescriptionChange={(key, value) =>
        dispatch({ kind: "image-description-edited", key, value })
      }
      renderReading={
        obituaryLayout
          ? undefined
          : (image) => (
              <TranscribeControl
                state={transcribedKey === image.key ? transcription.state : { phase: "idle" }}
                busy={isBusy(transcription.state)}
                onTranscribe={() => transcribe(image)}
              />
            )
      }
    />
  );

  return { section, obituaryLayout, typeChanged };
}

function useRevokePreviewsOnUnmount(images: NewImage[]) {
  const latestRef = useRef(images);

  useEffect(() => {
    latestRef.current = images;
  }, [images]);

  useEffect(
    () => () => {
      for (const image of latestRef.current) URL.revokeObjectURL(image.previewUrl);
    },
    [],
  );
}

function isBusy(state: ReadingState): boolean {
  return state.phase === "preparing" || state.phase === "reading";
}

const OBITUARY_READING_MESSAGES = {
  reading: "Čitam fotografiju",
  done: "Ime je pročitano sa fotografije. Provjerite naslov, adresu i opis slike.",
  failed: "Nisam uspio pročitati ime. Popunite ručno.",
};

const TRANSCRIPTION_MESSAGES = {
  reading: "Čitam tekst",
  done: "Tekst dodan na kraj.",
  failed: "Nisam uspio pročitati tekst sa slike.",
};

function TranscribeControl({
  state,
  busy,
  onTranscribe,
}: {
  state: ReadingState;
  busy: boolean;
  onTranscribe: () => void;
}) {
  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={onTranscribe}
        className="h-auto min-h-10 max-w-full gap-2 whitespace-normal"
      >
        <ScanText className="h-4 w-4" aria-hidden="true" />
        Prepiši tekst sa slike
      </Button>
      <p aria-live="polite" className="text-muted-foreground text-xs">
        {readingStatusText(state, TRANSCRIPTION_MESSAGES)}
      </p>
    </div>
  );
}

function TitleField({
  field,
  draft,
  dispatch,
}: {
  field: PostFields["title"];
  draft: PostDraft;
  dispatch: DraftDispatch;
}) {
  const { defaultValue, ...inputProps } = getInputProps(field, { type: "text" });
  const noteId = `${field.id}-from-image`;
  const fromImage = draft.title.origin === "image";

  return (
    <FieldFrame
      id={inputProps.id}
      label="Naslov"
      errors={field.errors}
      describedBy={joinIds(inputProps["aria-describedby"], fromImage ? noteId : undefined)}
      invalid={inputProps["aria-invalid"]}
    >
      {(description) => (
        <>
          <Input
            {...inputProps}
            {...description}
            value={draft.title.value}
            onChange={(event) =>
              dispatch({ kind: "title-edited", value: event.currentTarget.value })
            }
            autoComplete="off"
            maxLength={MAX_TITLE_LENGTH}
            placeholder="Unesite naslov…"
            className={cn(field.errors?.length && "border-destructive")}
          />
          {fromImage ? <FromImageNote id={noteId} /> : null}
        </>
      )}
    </FieldFrame>
  );
}

/**
   While a new post is created the slug follows the title; typing a slug
   stops that until "Napravi iz naslova". A saved post's slug changes only
   when the editor types a new one.
 */
function SlugField({
  field,
  draft,
  dispatch,
  isEdit,
}: {
  field: PostFields["slug"];
  draft: PostDraft;
  dispatch: DraftDispatch;
  isEdit: boolean;
}) {
  const { defaultValue, ...inputProps } = getInputProps(field, { type: "text" });
  const slug = draftSlug(draft);
  const noteId = `${field.id}-from-image`;
  const fromImage = draft.slugSource === "title" && draft.title.origin === "image";

  return (
    <FieldFrame
      id={inputProps.id}
      label="Dio URL-a"
      hint={`Adresa objave: ${slug ? postHref(slug) : "popunite naslov"}`}
      errors={field.errors}
      describedBy={joinIds(inputProps["aria-describedby"], fromImage ? noteId : undefined)}
      invalid={inputProps["aria-invalid"]}
    >
      {(description) => (
        <>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              {...inputProps}
              {...description}
              value={slug}
              onChange={(event) =>
                dispatch({ kind: "slug-edited", value: event.currentTarget.value })
              }
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={MAX_SLUG_LENGTH}
              className={cn(field.errors?.length && "border-destructive")}
            />
            {!isEdit && draft.slugSource === "manual" ? (
              <Button
                type="button"
                variant="outline"
                className="shrink-0"
                onClick={() => dispatch({ kind: "slug-follows-title" })}
              >
                Napravi iz naslova
              </Button>
            ) : null}
          </div>
          {fromImage ? <FromImageNote id={noteId} /> : null}
        </>
      )}
    </FieldFrame>
  );
}

function TypeField({
  field,
  type,
  onChange,
}: {
  field: PostFields["type"];
  type: PostTypeValue;
  onChange: (type: PostTypeValue) => void;
}) {
  const { defaultValue, ...selectProps } = getSelectProps(field);

  return (
    <SelectField
      label="Vrsta"
      errors={field.errors}
      selectProps={{
        ...selectProps,
        value: type,
        onChange: (event) => {
          const value = event.currentTarget.value;

          if (isPostType(value)) onChange(value);
        },
      }}
    >
      {POST_TYPES.map((value) => (
        <option key={value} value={value}>
          {POST_TYPE_LABEL[value]}
        </option>
      ))}
    </SelectField>
  );
}

function joinIds(...ids: (string | undefined)[]): string | undefined {
  return ids.filter(Boolean).join(" ") || undefined;
}

type FlagToggleProps = {
  id: string;
  name?: string;
  icon: ReactNode;
  label: string;
  disabled?: boolean;
  describedBy?: string;
} & (
  | { defaultChecked: boolean; checked?: never; onCheckedChange?: never }
  | { checked: boolean; onCheckedChange: (checked: boolean) => void; defaultChecked?: never }
);

type PostFlagsProps = {
  post: SavedPost | undefined;
  draft: PostDraft;
  dispatch: DraftDispatch;
  webPushEnabled: boolean;
  notificationDecisionRecorded: boolean;
};

function PostFlags({
  post,
  draft,
  dispatch,
  webPushEnabled,
  notificationDecisionRecorded,
}: PostFlagsProps) {
  const [featured, setFeatured] = useState(post?.featured ?? false);
  const [pinned, setPinned] = useState(post?.pinned ?? false);

  return (
    <div className="space-y-3 pt-1">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-x-4 gap-y-1">
        <FlagToggle
          id="post-publish"
          name="publish"
          checked={draft.publish.value}
          onCheckedChange={(value) => dispatch({ kind: "flag-edited", flag: "publish", value })}
          icon={<Eye className="text-primary h-4 w-4" aria-hidden="true" />}
          label="Objavi odmah"
        />
        <PostNotificationFlag
          post={post}
          draft={draft}
          dispatch={dispatch}
          webPushEnabled={webPushEnabled}
          notificationDecisionRecorded={notificationDecisionRecorded}
        />
        <FlagToggle
          id="post-featured"
          name="featured"
          checked={featured}
          onCheckedChange={setFeatured}
          icon={<Star className="text-secondary h-4 w-4" aria-hidden="true" />}
          label="Istaknuto"
        />
        <FlagToggle
          id="post-pinned"
          name="pinned"
          checked={pinned}
          onCheckedChange={setPinned}
          icon={<Pin className="text-primary h-4 w-4" aria-hidden="true" />}
          label="Na vrhu"
        />
      </div>

      {featured && pinned && (
        <p role="status" className="text-primary text-sm font-medium">
          Objava će imati obje oznake. Među objavama na vrhu novije se prikazuju prve.
        </p>
      )}
      <p id={NOTIFY_HELP_ID} className="text-muted-foreground text-xs">
        {webPushEnabled
          ? "Obavijest se šalje samo pri prvoj objavi."
          : "Slanje obavijesti nije uključeno."}
      </p>
    </div>
  );
}

const NOTIFY_HELP_ID = "post-notify-on-publish-help";

function PostNotificationFlag({
  post,
  draft,
  dispatch,
  webPushEnabled,
  notificationDecisionRecorded,
}: PostFlagsProps) {
  const notificationDisabled =
    !webPushEnabled || post?.status === "published" || notificationDecisionRecorded;

  return (
    <>
      {notificationDisabled && post?.notifyOnPublish ? (
        <input type="hidden" name="notifyOnPublish" value="on" />
      ) : null}

      <FlagToggle
        id="post-notify-on-publish"
        name={notificationDisabled ? undefined : "notifyOnPublish"}
        checked={draft.notify.value}
        onCheckedChange={(value) => dispatch({ kind: "flag-edited", flag: "notify", value })}
        disabled={notificationDisabled}
        describedBy={NOTIFY_HELP_ID}
        icon={<Bell className="text-primary h-4 w-4" aria-hidden="true" />}
        label="Pošalji obavijest"
      />
    </>
  );
}

/**
   Tiptap reports an update when it loads, because it rewrites the HTML it
   gets. Only updates after the person types, pastes, drops, or clicks in it
   count as their edit; until then a template may still replace the body.
 */
function PostBodyField({
  field,
  draft,
  dispatch,
}: {
  field: FieldMetadata<string>;
  draft: PostDraft;
  dispatch: DraftDispatch;
}) {
  const touchedRef = useRef(false);

  const markTouched = () => {
    touchedRef.current = true;
  };

  return (
    <div className="space-y-1.5">
      <Label htmlFor={field.id}>Tekst</Label>
      <input type="hidden" name={field.name} value={draft.body.value} />
      <div
        onKeyDownCapture={markTouched}
        onBeforeInputCapture={markTouched}
        onCompositionStartCapture={markTouched}
        onPasteCapture={markTouched}
        onDropCapture={markTouched}
        onPointerDownCapture={markTouched}
      >
        <RichEditor
          id={field.id}
          label="Tekst"
          describedBy={field.errorId}
          value={draft.body.value}
          onChange={(value) => {
            if (touchedRef.current) dispatch({ kind: "body-edited", value });
          }}
          placeholder="Počnite pisati tekst objave…"
        />
      </div>
      <p id={field.errorId} aria-live="polite" className="text-destructive text-xs empty:hidden">
        {field.errors?.[0]}
      </p>
    </div>
  );
}

/**
   On the create page the button names what saving does: "Objavi" publishes,
   "Sačuvaj" keeps a draft, and a line says when subscribers get notified.
 */
function PostFormActions({
  notificationDecisionRecorded,
  post,
  draft,
  webPushEnabled,
  cancelTo,
  submitting,
}: {
  post: SavedPost | undefined;
  draft: PostDraft;
  webPushEnabled: boolean;
  cancelTo?: string;
  submitting?: boolean;
  notificationDecisionRecorded: boolean;
}) {
  const notifiesSubscribers =
    post?.status !== "published" &&
    !notificationDecisionRecorded &&
    draft.publish.value &&
    draft.notify.value &&
    webPushEnabled;
  const saveLabel = post ? "Spremi izmjene" : draft.publish.value ? "Objavi" : "Sačuvaj";

  return (
    <FormActions sticky className="flex-wrap gap-1.5 px-2 py-2 sm:px-4 sm:py-3">
      <p
        id="post-submit-note"
        role="status"
        className="text-muted-foreground mr-auto w-full px-1 text-xs @3xl:w-auto"
      >
        {notifiesSubscribers ? "Pretplatnici će dobiti obavijest." : "Obavijest se neće poslati."}
      </p>
      {cancelTo ? (
        <Button type="button" variant="ghost" asChild>
          <Link to={cancelTo}>Odustani</Link>
        </Button>
      ) : null}
      {post ? (
        <Button type="button" variant="outline" className="gap-2" asChild>
          <Link to={adminPostPreviewHref(post.id)}>
            <Eye className="h-4 w-4" aria-hidden="true" />
            Pregled
          </Link>
        </Button>
      ) : null}
      <Button type="submit" disabled={submitting} aria-describedby="post-submit-note">
        {submitting ? "Spremanje…" : saveLabel}
      </Button>
    </FormActions>
  );
}

function FlagToggle({
  id,
  name,
  icon,
  label,
  disabled,
  describedBy,
  ...checkedState
}: FlagToggleProps) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium has-disabled:cursor-not-allowed has-disabled:opacity-70"
    >
      <Checkbox
        id={id}
        name={name}
        {...("checked" in checkedState && checkedState.onCheckedChange
          ? {
              checked: checkedState.checked,
              onCheckedChange: (value) => checkedState.onCheckedChange(value === true),
            }
          : { defaultChecked: checkedState.defaultChecked })}
        disabled={disabled}
        aria-describedby={describedBy}
      />
      {icon}
      <span className="text-nowrap">{label}</span>
    </label>
  );
}

function VideosSection({ videos }: { videos?: PostFormVideo[] }) {
  // Rows carry a stable key so removing one from the middle keeps the remaining
  // inputs attached to their own DOM nodes.
  const [rows, setRows] = useState<{ key: number; url: string }[]>(() =>
    (videos && videos.length > 0 ? videos.map((video) => video.url) : [""]).map((url, key) => ({
      key,
      url,
    })),
  );

  const updateUrl = (key: number, value: string) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, url: value } : row)));

  const removeUrl = (key: number) => setRows((current) => current.filter((row) => row.key !== key));

  const addUrl = () =>
    setRows((current) => [
      ...current,
      { key: Math.max(-1, ...current.map((row) => row.key)) + 1, url: "" },
    ]);

  const filledCount = rows.filter((row) => row.url.trim()).length;
  const canAddMore = rows.length < MAX_VIDEOS_PER_POST;

  return (
    <section aria-label="Video" className="border-border space-y-3 rounded-md border p-4">
      <header className="flex items-center justify-between gap-3">
        <h3 className="font-display flex items-center gap-2 text-sm font-semibold">
          <Play className="text-destructive h-4 w-4" aria-hidden="true" />
          Video (YouTube)
        </h3>
        <span className="text-muted-foreground text-xs">
          {filledCount}/{MAX_VIDEOS_PER_POST} · nije obavezno
        </span>
      </header>

      <ul className="space-y-3">
        {rows.map(({ key, url }, index) => (
          <VideoRow
            key={key}
            url={url}
            index={index}
            onChange={(value) => updateUrl(key, value)}
            onRemove={() => removeUrl(key)}
          />
        ))}
      </ul>

      {canAddMore ? (
        <Button type="button" variant="outline" size="sm" onClick={addUrl} className="gap-2">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Dodaj video
        </Button>
      ) : (
        <p className="text-muted-foreground text-xs">
          Dosegli ste maksimum od {MAX_VIDEOS_PER_POST} videa.
        </p>
      )}

      <p className="text-muted-foreground text-xs">
        Podržani su YouTube linkovi, npr. https://www.youtube.com/watch?v=...
      </p>
    </section>
  );
}

function VideoRow({
  url,
  index,
  onChange,
  onRemove,
}: {
  url: string;
  index: number;
  onChange: (value: string) => void;
  onRemove: () => void;
}) {
  const trimmed = url.trim();
  const parsed = trimmed ? parseYouTubeUrl(trimmed) : null;
  const invalid = Boolean(trimmed) && !parsed;
  const errorId = invalid ? `video-url-${index}-error` : undefined;

  return (
    <li className="space-y-2">
      <div className="flex items-start gap-2">
        <Input
          name="videoUrl"
          type="url"
          inputMode="url"
          autoComplete="off"
          value={url}
          onChange={(event) => onChange(event.currentTarget.value)}
          aria-label={`YouTube link ${index + 1}`}
          aria-describedby={errorId}
          aria-invalid={invalid || undefined}
          placeholder="https://www.youtube.com/watch?v=..."
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Ukloni video ${index + 1}`}
          onClick={onRemove}
          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {invalid ? (
        <p id={errorId} className="text-destructive text-xs">
          Unesite ispravan YouTube link.
        </p>
      ) : null}

      {parsed ? (
        <div className="bg-muted relative aspect-video w-full max-w-xs overflow-hidden rounded-xl">
          <img
            src={youtubeThumbnailUrl(parsed.videoId)}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
          <span
            aria-hidden="true"
            className="bg-background/90 text-foreground absolute inset-0 m-auto inline-flex h-12 w-12 items-center justify-center rounded-full shadow-md"
          >
            <Play className="h-5 w-5 translate-x-0.5 fill-current" />
          </span>
        </div>
      ) : null}
    </li>
  );
}

function ImageAltTextarea({
  defaultValue,
  id,
  name,
}: {
  defaultValue?: string | null;
  id: string;
  name: string;
}) {
  return (
    <Textarea
      id={id}
      name={name}
      defaultValue={defaultValue ?? ""}
      maxLength={MAX_IMAGE_ALT_TEXT_LENGTH}
      rows={2}
      placeholder="Kratak opis slike"
      className="resize-none px-2 py-1.5 text-xs leading-relaxed"
    />
  );
}

type ExistingImageProps = {
  postId: string;
  image: PostFormImage;
};

function ExistingImage({ postId, image }: ExistingImageProps) {
  const fetcher = useFetcher();

  useFetcherToast(fetcher);

  const pending = fetcher.state !== "idle";
  const imageId = image.id;
  const altInputId = `image-alt-${imageId}`;

  const requestDelete = () => {
    const body = new FormData();

    body.append("intent", PostAdminIntents.DeleteImage);
    body.append("id", postId);
    body.append("imageId", imageId);
    void fetcher.submit(body, { method: "post" });
  };

  return (
    <li className="border-border bg-background overflow-hidden rounded-md border">
      <img
        src={postImageHref(imageId)}
        alt={image.altText ?? ""}
        loading="lazy"
        className="aspect-video w-full object-cover"
      />

      <div className="border-border space-y-2 border-t p-2">
        <div className="space-y-1 text-left">
          <Label htmlFor={altInputId} className="text-xs">
            Opis slike
          </Label>
          <ImageAltTextarea
            id={altInputId}
            name={`imageAltText:${imageId}`}
            defaultValue={image.altText ?? ""}
          />
        </div>

        <div className="text-right">
          <ConfirmAction
            onConfirm={requestDelete}
            title="Obrisati sliku?"
            description="Slika će biti trajno uklonjena iz ove objave. Ako se predomislite, morat ćete je ponovo dodati."
            confirmLabel="Obriši sliku"
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending}
              className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {pending ? "Brisanje…" : "Obriši"}
            </Button>
          </ConfirmAction>
        </div>
      </div>
    </li>
  );
}
