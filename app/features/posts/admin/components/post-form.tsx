import { useEffect, useState } from "react";
import { Form, Link, useFetcher } from "react-router";

import {
  getFormProps,
  getInputProps,
  getSelectProps,
  useForm,
  type SubmissionResult,
  type FieldMetadata,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { Bell, Eye, ImagePlus, Pin, Play, Plus, Star, Trash2 } from "lucide-react";

import { Field } from "#app/components/forms/field";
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
import { RichEditor } from "#app/features/posts/admin/components/rich-editor";
import { PostAdminIntents } from "#app/features/posts/admin/post-intents";
import { adminPostPreviewHref, postImageHref } from "#app/features/posts/post-routes";
import {
  MAX_IMAGES_PER_POST,
  MAX_IMAGE_ALT_TEXT_LENGTH,
  PostFormSchema,
} from "#app/features/posts/post-schema";
import type { PostStatusValue } from "#app/features/posts/post-status";
import { POST_TYPES, POST_TYPE_LABEL } from "#app/features/posts/post-type";
import {
  MAX_VIDEOS_PER_POST,
  parseYouTubeUrl,
  youtubeThumbnailUrl,
} from "#app/features/posts/post-video";
import { IntentInput } from "#app/lib/intent";

type PostFormImage = { id: string; altText: string | null };
type PostFormVideo = { id: string; url: string; providerId: string };

type PostFormProps = {
  /**
     When present, the form is in "edit" mode: defaults prefill, the
     intent switches to `update`, and the existing image row is shown
     with per-image delete buttons.
   */
  post?: {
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
  lastResult?: SubmissionResult<string[]> | null;
  submitting?: boolean;
  /** When set, 'Odustani' navigates here (post list). */
  cancelTo?: string;
  webPushEnabled: boolean;
  notificationDecisionRecorded?: boolean;
};

/**
   Multipart admin form for create/update on `/admin/objave/nova` and
   `/admin/objave/:id`. New files ride in `images`; per-image deletes
   use `useFetcher` so they do not reset the rest of the form.
 */
export function PostForm({
  post,
  lastResult,
  submitting,
  cancelTo,
  webPushEnabled,
  notificationDecisionRecorded = false,
}: PostFormProps) {
  const isEdit = Boolean(post);
  const [form, fields] = usePostForm(post, lastResult);

  const existingCount = post?.images.length ?? 0;
  const remainingSlots = Math.max(0, MAX_IMAGES_PER_POST - existingCount);

  return (
    <Form
      method="post"
      {...getFormProps(form)}
      encType="multipart/form-data"
      className="flex flex-col"
    >
      <IntentInput intent={isEdit ? PostAdminIntents.Update : PostAdminIntents.Create} />
      {isEdit ? <input type="hidden" name="id" value={post!.id} /> : null}

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {form.errors?.length ? (
          <Alert variant="destructive">
            <AlertDescription>{form.errors[0]}</AlertDescription>
          </Alert>
        ) : null}

        <PostDetailsFields fields={fields} />

        <PostFlags
          lastResult={lastResult}
          post={post}
          webPushEnabled={webPushEnabled}
          notificationDecisionRecorded={notificationDecisionRecorded}
        />

        <PostBodyField field={fields.body} initialBody={post?.body ?? ""} />

        <ImagesSection post={post} remainingSlots={remainingSlots} />
        <VideosSection videos={post?.videos} />
      </div>

      <PostFormActions post={post} cancelTo={cancelTo} submitting={submitting} />
    </Form>
  );
}

type FlagToggleProps = {
  id: string;
  name?: string;
  defaultChecked: boolean;
  icon: React.ReactNode;
  label: string;
  disabled?: boolean;
  describedBy?: string;
};

function usePostForm(post: PostFormProps["post"], lastResult: PostFormProps["lastResult"]) {
  return useForm({
    id: "post-form",
    lastResult,
    defaultValue: post
      ? { title: post.title, slug: post.slug, type: post.type, body: post.body }
      : undefined,
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: PostFormSchema });
    },
  });
}

function PostDetailsFields({ fields }: { fields: ReturnType<typeof usePostForm>[1] }) {
  return (
    <>
      <Field
        label="Naslov"
        errors={fields.title.errors}
        inputProps={{
          ...getInputProps(fields.title, { type: "text" }),
          autoComplete: "off",
          maxLength: 200,
          placeholder: "Unesite naslov…",
        }}
      />

      <Field
        label="Dio URL-a"
        hint="Pojavljuje se u adresi stranice, npr. /objave/hutba-petak."
        errors={fields.slug.errors}
        inputProps={{
          ...getInputProps(fields.slug, { type: "text" }),
          autoComplete: "off",
          maxLength: 80,
        }}
      />

      <SelectField
        label="Vrsta"
        errors={fields.type.errors}
        selectProps={getSelectProps(fields.type)}
        placeholder="Odaberite vrstu objave"
      >
        {POST_TYPES.map((value) => (
          <option key={value} value={value}>
            {POST_TYPE_LABEL[value]}
          </option>
        ))}
      </SelectField>
    </>
  );
}

function PostFlags({
  lastResult,
  post,
  webPushEnabled,
  notificationDecisionRecorded,
}: Pick<PostFormProps, "post" | "lastResult" | "webPushEnabled" | "notificationDecisionRecorded">) {
  return (
    <div className="grid items-start gap-x-6 gap-y-4 pt-1 sm:grid-cols-2 xl:grid-cols-4">
      <FlagToggle
        id="post-publish"
        name="publish"
        defaultChecked={post?.status === "published"}
        icon={<Eye className="text-primary h-4 w-4" aria-hidden="true" />}
        label="Objavi odmah"
      />
      <PostNotificationFlag
        lastResult={lastResult}
        post={post}
        webPushEnabled={webPushEnabled}
        notificationDecisionRecorded={notificationDecisionRecorded}
      />
      <FlagToggle
        id="post-featured"
        name="featured"
        defaultChecked={post?.featured ?? false}
        icon={<Star className="text-secondary h-4 w-4" aria-hidden="true" />}
        label="Istaknuto"
      />
      <FlagToggle
        id="post-pinned"
        name="pinned"
        defaultChecked={post?.pinned ?? false}
        icon={<Pin className="text-primary h-4 w-4" aria-hidden="true" />}
        label="Na vrhu"
      />
    </div>
  );
}

function PostNotificationFlag({
  lastResult,
  post,
  webPushEnabled,
  notificationDecisionRecorded,
}: Pick<PostFormProps, "post" | "lastResult" | "webPushEnabled" | "notificationDecisionRecorded">) {
  const notificationDisabled =
    !webPushEnabled || post?.status === "published" || notificationDecisionRecorded;

  return (
    <div className="min-w-0 space-y-1">
      {notificationDisabled && post?.notifyOnPublish ? (
        <input type="hidden" name="notifyOnPublish" value="on" />
      ) : null}

      <FlagToggle
        id="post-notify-on-publish"
        name={notificationDisabled ? undefined : "notifyOnPublish"}
        defaultChecked={
          !notificationDisabled && lastResult?.initialValue
            ? lastResult.initialValue.notifyOnPublish === "on"
            : (post?.notifyOnPublish ?? webPushEnabled)
        }
        disabled={notificationDisabled}
        describedBy="post-notify-on-publish-help"
        icon={<Bell className="text-primary h-4 w-4" aria-hidden="true" />}
        label="Pošalji obavijest"
      />

      <p id="post-notify-on-publish-help" className="text-muted-foreground pl-12 text-xs">
        {webPushEnabled
          ? "Šalje se samo pri prvoj objavi. Provjerite da li je već zakazan podsjetnik."
          : "Slanje obavijesti nije uključeno."}
      </p>
    </div>
  );
}

function PostBodyField({
  field,
  initialBody,
}: {
  field: FieldMetadata<string>;
  initialBody: string;
}) {
  const [bodyHtml, setBodyHtml] = useState(initialBody);

  return (
    <div className="space-y-1.5">
      <Label htmlFor={field.id}>Tekst</Label>
      <input type="hidden" name={field.name} value={bodyHtml} />
      <RichEditor
        id={field.id}
        label="Tekst"
        value={bodyHtml}
        onChange={setBodyHtml}
        placeholder="Počnite pisati tekst objave…"
      />
      {field.errors?.length ? <p className="text-destructive text-xs">{field.errors[0]}</p> : null}
    </div>
  );
}

function PostFormActions({
  post,
  cancelTo,
  submitting,
}: Pick<PostFormProps, "post" | "cancelTo" | "submitting">) {
  return (
    <FormActions>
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
      <Button type="submit" disabled={submitting}>
        {submitting ? "Spremanje…" : post ? "Spremi izmjene" : "Sačuvaj"}
      </Button>
    </FormActions>
  );
}

function FlagToggle({
  id,
  name,
  defaultChecked,
  icon,
  label,
  disabled,
  describedBy,
}: FlagToggleProps) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-center gap-2 text-sm font-medium has-disabled:cursor-not-allowed has-disabled:opacity-70"
    >
      <Checkbox
        id={id}
        name={name}
        defaultChecked={defaultChecked}
        disabled={disabled}
        aria-describedby={describedBy}
      />
      {icon}
      <span className="text-nowrap">{label}</span>
    </label>
  );
}

type ImagesSectionProps = {
  post: PostFormProps["post"];
  remainingSlots: number;
};

type PendingImagePreview = {
  file: File;
  previewUrl: string;
};

/**
   Image row rendered inside the main post form. Newly attached files
   ride along with the main `<form>` submission as `name="images"`; the
   per-image delete action goes through a `useFetcher` so the admin
   doesn't lose unsaved body text when they prune an existing image.
 */
function ImagesSection({ post, remainingSlots }: ImagesSectionProps) {
  const [pending, setPending] = useState<PendingImagePreview[]>([]);

  useEffect(() => {
    return () => {
      for (const image of pending) {
        URL.revokeObjectURL(image.previewUrl);
      }
    };
  }, [pending]);

  const handleFiles = (list: FileList | null) => {
    const files = list ? [...list].slice(0, remainingSlots) : [];

    setPending((current) => {
      for (const image of current) {
        URL.revokeObjectURL(image.previewUrl);
      }

      return files.map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file),
      }));
    });
  };

  const canAddMore = remainingSlots > 0;

  return (
    <section aria-label="Slike" className="border-border space-y-3 rounded-md border p-4">
      <header className="flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold">Slike</h3>
        <span className="text-muted-foreground text-xs">
          {post ? post.images.length : 0}/{MAX_IMAGES_PER_POST} · nije obavezno
        </span>
      </header>

      {post && post.images.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-3">
          {post.images.map((image) => (
            <ExistingImage key={image.id} postId={post.id} image={image} />
          ))}
        </ul>
      ) : null}

      {canAddMore ? (
        <div className="space-y-2">
          <input
            type="file"
            name="images"
            accept="image/jpeg,image/png,image/webp"
            multiple
            aria-label="Dodajte slike za objavu"
            onChange={(event) => handleFiles(event.currentTarget.files)}
            className="file:bg-muted file:text-foreground hover:file:bg-accent block w-full cursor-pointer text-sm file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:px-3 file:py-1.5 file:text-sm file:font-medium"
          />
          <PendingImages pending={pending} remainingSlots={remainingSlots} />
        </div>
      ) : (
        <p className="text-muted-foreground text-xs">
          Dosegli ste maksimum od {MAX_IMAGES_PER_POST} slika. Obrišite jednu prije dodavanja nove.
        </p>
      )}
    </section>
  );
}

function PendingImages({
  pending,
  remainingSlots,
}: {
  pending: PendingImagePreview[];
  remainingSlots: number;
}) {
  return (
    <>
      <p className="text-muted-foreground flex items-center gap-1 text-xs">
        <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
        {pending.length === 0
          ? `Možete dodati do ${remainingSlots} ${remainingSlots === 1 ? "sliku" : "slike"} (JPEG, PNG, WebP).`
          : `${pending.length} ${pending.length === 1 ? "slika odabrana" : "slike odabrane"}.`}
      </p>

      {pending.length > 0 ? (
        <div className="space-y-3 pt-1">
          <div className="bg-muted/50 border-border flex items-center justify-between rounded-xl border border-dashed px-3 py-2">
            <p className="text-foreground text-sm font-medium">Pregled prije slanja</p>
            <span className="text-muted-foreground text-xs">
              {pending.length}/{remainingSlots} za slanje
            </span>
          </div>

          <ul className="grid gap-3 sm:grid-cols-3">
            {pending.map((image, index) => (
              <li
                key={`${image.file.name}-${image.file.lastModified}-${image.file.size}`}
                className="border-border bg-card overflow-hidden rounded-xl border shadow-sm"
              >
                <div className="bg-muted relative aspect-video overflow-hidden">
                  <img
                    src={image.previewUrl}
                    alt={`Pregled slike ${image.file.name}`}
                    className="h-full w-full object-cover"
                  />
                  <div className="bg-primary/90 text-primary-foreground absolute top-2 left-2 rounded-full px-2 py-0.5 text-[11px] font-medium">
                    Nova slika
                  </div>
                </div>
                <div className="border-border space-y-1 border-t px-3 py-2">
                  <p className="text-foreground truncate text-sm font-medium">{image.file.name}</p>
                  <p className="text-muted-foreground text-xs">{formatFileSize(image.file.size)}</p>
                  <div className="space-y-1 pt-1 text-left">
                    <Label htmlFor={`new-image-alt-${index}`} className="text-xs">
                      Opis slike
                    </Label>
                    <ImageAltTextarea id={`new-image-alt-${index}`} name="newImageAltText" />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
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

function formatFileSize(bytes: number) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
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
