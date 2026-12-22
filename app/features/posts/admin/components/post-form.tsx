import { useEffect, useReducer, useRef, useState, type Dispatch, type ReactNode } from "react";
import { Link, useFetcher } from "react-router";

import {
  FormProvider,
  getFormProps,
  getInputProps,
  getSelectProps,
  useForm,
  type SubmissionResult,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { Eye, ScanText, Trash2 } from "lucide-react";

import { EditorForm } from "#app/components/forms/editor-form";
import { FieldFrame } from "#app/components/forms/field-frame";
import { FormActions } from "#app/components/forms/form-actions";
import { focusRichTextError, RichTextField } from "#app/components/forms/rich-text-field";
import { SelectField } from "#app/components/forms/select-field";
import { useEarlyEdit } from "#app/components/forms/use-early-edit";
import { useOwnField } from "#app/components/forms/use-own-field";
import { Alert, AlertDescription } from "#app/components/ui/alert";
import { Button } from "#app/components/ui/button";
import { ConfirmAction } from "#app/components/ui/confirm-action";
import { Input } from "#app/components/ui/input";
import { Label } from "#app/components/ui/label";
import { Textarea } from "#app/components/ui/textarea";
import { FromImageNote } from "#app/features/posts/admin/components/from-image-note";
import { NewImagesSection } from "#app/features/posts/admin/components/new-images-section";
import {
  PostEventsSection,
  toEventFormValue,
} from "#app/features/posts/admin/components/post-events-section";
import { PostFlags } from "#app/features/posts/admin/components/post-flags";
import { VideosSection } from "#app/features/posts/admin/components/videos-section";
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
import type { AdminPostEvent } from "#app/features/posts/post-events.server";
import type { Highlight } from "#app/features/posts/post-highlight";
import { adminPostPreviewHref, postHref, postImageHref } from "#app/features/posts/post-routes";
import {
  MAX_IMAGES_PER_POST,
  MAX_TITLE_LENGTH,
  PostFormSchema,
  type PostFormInput,
  type PostFormOutput,
} from "#app/features/posts/post-schema";
import type { PostStatusValue } from "#app/features/posts/post-status";
import {
  POST_TYPES,
  POST_TYPE_LABEL,
  isPostType,
  type PostTypeValue,
} from "#app/features/posts/post-type";
import { cn } from "#app/lib/cn";
import { checkNewImages } from "#app/lib/image-checks";
import { IntentInput } from "#app/lib/intent";
import { MAX_SLUG_LENGTH } from "#app/lib/slugify";
import { MAX_IMAGE_ALT_TEXT_LENGTH } from "#app/lib/upload-limits";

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
  featured: Highlight | null;
  pinned: Highlight | null;
  notifyOnPublish: boolean;
  projectId: string | null;
  images: PostFormImage[];
  videos?: PostFormVideo[];
  events: AdminPostEvent[];
};

type PostFormProps = {
  lastResult?: SubmissionResult<string[]> | null;
  submitting?: boolean;
  /** When set, 'Odustani' navigates here (post list). */
  cancelTo?: string;
  webPushEnabled: boolean;
  canScheduleReminders: boolean;
  notificationDecisionRecorded?: boolean;
  /** Projects a post can belong to. */
  projects: { id: string; name: string }[];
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
      newPost: {
        createId: string;
        type: PostTypeValue;
        templateContext: TemplateContext;
        projectId: string | null;
      };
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
  canScheduleReminders,
  notificationDecisionRecorded = false,
  projects,
  onTypeChange,
}: PostFormProps) {
  const isEdit = post !== undefined;
  const savedImages = post?.images ?? [];
  const templateContext = newPost?.templateContext ?? { bankDetails: null, webPushEnabled };
  const [draft, dispatch] = useReducer(postDraftReducer, undefined, () =>
    post
      ? savedPostDraftOf(post)
      : newPostDraft(newPost.type, newPost.templateContext, newPost.projectId),
  );
  const [form, fields] = usePostForm(post, lastResult);
  const images = useNewImages({
    draft,
    dispatch,
    isEdit,
    savedCount: savedImages.length,
    savedImages:
      post && savedImages.length > 0 ? <SavedImages postId={post.id} images={savedImages} /> : null,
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
      trackField={(name, value) => countsAsUnsavedEdit(name, value, savedImages)}
      encType="multipart/form-data"
      className="@container flex flex-col"
    >
      {post ? (
        <>
          <IntentInput intent={PostAdminIntents.Update} />
          <input type="hidden" name="id" value={post.id} />
        </>
      ) : (
        <>
          <IntentInput intent={PostAdminIntents.Create} />
          <input type="hidden" name="createId" value={newPost.createId} />
          <input type="hidden" name="slugSource" value={draft.slugSource} />
        </>
      )}

      <div className="flex-1 space-y-5 px-4 py-5 sm:px-6 sm:py-6">
        {form.errors?.length ? (
          <Alert variant="destructive">
            <AlertDescription>{form.errors[0]}</AlertDescription>
          </Alert>
        ) : null}

        <FormProvider context={form.context}>
          <PostFormLayout
            photosFirst={images.obituaryLayout}
            photos={images.section}
            videos={<VideosSection videos={post?.videos} />}
            settings={
              <>
                {projects.length > 0 ? (
                  <ProjectField
                    field={fields.projectId}
                    projects={projects}
                    draft={draft}
                    onChange={(projectId) =>
                      dispatch({ kind: "project-changed", projectId, context: templateContext })
                    }
                  />
                ) : null}
                <PostFlags
                  post={post}
                  draft={draft}
                  dispatch={dispatch}
                  webPushEnabled={webPushEnabled}
                  notificationDecisionRecorded={notificationDecisionRecorded}
                  highlightErrors={{
                    featured: fields.featuredUntil.errors,
                    pinned: fields.pinnedUntil.errors,
                  }}
                />
              </>
            }
          >
            <TitleField field={fields.title} draft={draft} dispatch={dispatch} />
            <SlugField field={fields.slug} draft={draft} dispatch={dispatch} isEdit={isEdit} />
            <TypeField field={fields.type} type={draft.type} onChange={changeType} />

            <PostEventsSection
              form={form}
              field={fields.events}
              canSchedule={canScheduleReminders}
              published={draft.publish.value}
            />

            <RichTextField
              id={fields.body.id}
              name={fields.body.name}
              label="Tekst"
              errorId={fields.body.errorId}
              errors={fields.body.errors}
              value={draft.body.value}
              onEdit={(value) => dispatch({ kind: "body-edited", value })}
              placeholder="Počnite pisati tekst objave…"
            />
          </PostFormLayout>
        </FormProvider>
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

/** Photos follow the fields, or come first and sit beside them on a laptop. */
function PostFormLayout({
  photosFirst,
  photos,
  videos,
  settings,
  children,
}: {
  photosFirst: boolean;
  photos: ReactNode;
  videos: ReactNode;
  settings: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid min-w-0 grid-cols-1 items-start gap-6",
        photosFirst
          ? "@3xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
          : "@3xl:grid-cols-[minmax(0,1fr)_17rem]",
      )}
    >
      {photosFirst ? <div className="@3xl:sticky @3xl:top-24">{photos}</div> : null}

      <div className="min-w-0 space-y-5">
        {children}
        {photosFirst ? null : photos}
        {videos}
      </div>
      <section
        className={cn(
          "bg-muted/40 rounded-xl border p-4",
          photosFirst ? "@3xl:col-start-2" : "@3xl:sticky @3xl:top-24",
        )}
      >
        <h2 className="font-display mb-3 text-lg font-semibold">Postavke objave</h2>
        {settings}
      </section>
    </div>
  );
}

function countsAsUnsavedEdit(
  name: string,
  value: FormDataEntryValue,
  savedImages: PostFormImage[],
): boolean {
  if (name === "videoUrl") return typeof value === "string" && value.trim() !== "";
  if (name === "slugSource") return false;

  // Deleting a saved image persists immediately, separately from the post.
  if (name.startsWith("imageAltText:")) {
    return savedImages.some((image) => name === `imageAltText:${image.id}`);
  }

  return true;
}

function savedPostDraftOf(post: SavedPost): PostDraft {
  return savedPostDraft({
    type: isPostType(post.type) ? post.type : POST_TYPES[0],
    title: post.title,
    slug: post.slug,
    body: post.body,
    published: post.status === "published",
    notifyOnPublish: post.notifyOnPublish,
    projectId: post.projectId,
  });
}

function usePostForm(post: SavedPost | undefined, lastResult: PostFormProps["lastResult"]) {
  return useForm<PostFormInput, PostFormOutput>({
    id: "post-form",
    lastResult,
    defaultValue: post
      ? {
          title: post.title,
          slug: post.slug,
          type: post.type,
          body: post.body,
          events: post.events.map((event) => toEventFormValue(event)),
        }
      : undefined,
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ form, formData }) {
      const submission = parseWithZod(formData, { schema: PostFormSchema });

      focusRichTextError(form, "body", submission);

      return submission;
    },
  });
}

/**
   New photos, their checks, and reading them. A new obituary reads its
   first photo as soon as it is added; other types offer transcription per
   photo.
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
      fullMessage: `Objava može imati najviše ${MAX_IMAGES_PER_POST} slike.`,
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
  field: formField,
  draft,
  dispatch,
}: {
  field: PostFields["title"];
  draft: PostDraft;
  dispatch: DraftDispatch;
}) {
  const field = useOwnField(formField);
  const { defaultValue, ...inputProps } = getInputProps(field, { type: "text" });
  const noteId = `${field.id}-from-image`;
  const fromImage = draft.title.origin === "image";
  const changeTitle = (value: string) => dispatch({ kind: "title-edited", value });
  const titleRef = useEarlyEdit<HTMLInputElement>(draft.title.value, changeTitle);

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
            ref={titleRef}
            value={draft.title.value}
            onChange={(event) => changeTitle(event.currentTarget.value)}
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
  field: formField,
  draft,
  dispatch,
  isEdit,
}: {
  field: PostFields["slug"];
  draft: PostDraft;
  dispatch: DraftDispatch;
  isEdit: boolean;
}) {
  const field = useOwnField(formField);
  const { defaultValue, ...inputProps } = getInputProps(field, { type: "text" });
  const slug = draftSlug(draft);
  const noteId = `${field.id}-from-image`;
  const fromImage = draft.slugSource === "title" && draft.title.origin === "image";
  const changeSlug = (value: string) => dispatch({ kind: "slug-edited", value });
  const slugRef = useEarlyEdit<HTMLInputElement>(slug, changeSlug);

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
              ref={slugRef}
              value={slug}
              onChange={(event) => changeSlug(event.currentTarget.value)}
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
  field: formField,
  type,
  onChange,
}: {
  field: PostFields["type"];
  type: PostTypeValue;
  onChange: (type: PostTypeValue) => void;
}) {
  const field = useOwnField(formField);
  const { defaultValue, ...selectProps } = getSelectProps(field);

  const changeType = (value: string) => {
    if (isPostType(value)) onChange(value);
  };

  const typeRef = useEarlyEdit<HTMLSelectElement>(type, changeType);

  return (
    <SelectField
      label="Vrsta"
      errors={field.errors}
      selectProps={{
        ...selectProps,
        ref: typeRef,
        value: type,
        onChange: (event) => changeType(event.currentTarget.value),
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

function ProjectField({
  field: formField,
  projects,
  draft,
  onChange,
}: {
  field: PostFields["projectId"];
  projects: PostFormProps["projects"];
  draft: PostDraft;
  onChange: (projectId: string | null) => void;
}) {
  const field = useOwnField(formField);
  const { defaultValue, ...selectProps } = getSelectProps(field);
  const value = draft.projectId ?? "";
  const changeProject = (id: string) => onChange(id || null);
  const projectRef = useEarlyEdit<HTMLSelectElement>(value, changeProject);

  return (
    <div className="mb-4">
      <SelectField
        label="Projekat (nije obavezno)"
        hint={
          draft.projectId && draft.type === "sergija"
            ? "Podaci za uplatu projekta prikazuju se uz sergiju sami dok je prikupljanje aktivno. Ne upisujte ih u tekst."
            : "Objava se prikazuje i među novostima projekta."
        }
        errors={field.errors}
        selectProps={{
          ...selectProps,
          ref: projectRef,
          value,
          onChange: (event) => changeProject(event.currentTarget.value),
        }}
      >
        <option value="">Nije dio projekta</option>
        {projects.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectField>
    </div>
  );
}

function joinIds(...ids: (string | undefined)[]): string | undefined {
  return ids.filter(Boolean).join(" ") || undefined;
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
  const willNotify =
    webPushEnabled &&
    post?.status !== "published" &&
    !notificationDecisionRecorded &&
    draft.notify.value;

  return (
    <FormActions className="gap-1.5 px-2 py-2 sm:px-4 sm:py-3">
      <p
        id="post-submit-note"
        role="status"
        className="text-muted-foreground mr-auto w-full px-1 text-xs @3xl:w-auto"
      >
        {notificationNote(willNotify, draft.publish.value)}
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
        {submitting ? "Spremanje…" : saveLabel(post, draft)}
      </Button>
    </FormActions>
  );
}

function notificationNote(willNotify: boolean, publishes: boolean): string {
  if (!willNotify) return "Obavijest se neće poslati.";

  return publishes ? "Pretplatnici će dobiti obavijest." : "Obavijest se šalje kad objavite.";
}

function saveLabel(post: SavedPost | undefined, draft: PostDraft): string {
  if (post) return "Spremi izmjene";

  return draft.publish.value ? "Objavi" : "Sačuvaj";
}

function SavedImages({ postId, images }: { postId: string; images: PostFormImage[] }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13.5rem),1fr))] gap-3">
      {images.map((image) => (
        <ExistingImage key={image.id} postId={postId} image={image} />
      ))}
    </ul>
  );
}

type ExistingImageProps = {
  postId: string;
  image: PostFormImage;
};

function ExistingImage({ postId, image }: ExistingImageProps) {
  const fetcher = useFetcher();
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
          <Textarea
            id={altInputId}
            name={`imageAltText:${imageId}`}
            defaultValue={image.altText ?? ""}
            maxLength={MAX_IMAGE_ALT_TEXT_LENGTH}
            rows={2}
            placeholder="Kratak opis slike"
            className="resize-none px-2 py-1.5 text-xs leading-relaxed"
          />
        </div>

        <div className="text-right">
          <ConfirmAction
            onConfirm={requestDelete}
            title="Obrisati sliku?"
            description="Slika će biti trajno uklonjena iz ove objave. Ako se predomislite, morat ćete je ponovo dodati."
            confirmLabel="Obriši sliku"
          >
            <Button type="button" variant="remove" size="sm" disabled={pending}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {pending ? "Brisanje…" : "Obriši"}
            </Button>
          </ConfirmAction>
        </div>
      </div>
    </li>
  );
}
