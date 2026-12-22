import { useState } from "react";
import { Link, useFetcher } from "react-router";

import { Pencil, Star, Trash2 } from "lucide-react";

import { EditorSheet } from "#app/components/admin/editor-sheet";
import { EditorForm } from "#app/components/forms/editor-form";
import { ImageDropzone, ImageRefusals } from "#app/components/media/image-dropzone";
import { useAddedImages } from "#app/components/media/use-added-images";
import { Button } from "#app/components/ui/button";
import { ConfirmAction } from "#app/components/ui/confirm-action";
import { Label } from "#app/components/ui/label";
import { Textarea } from "#app/components/ui/textarea";
import { PhotoIntents } from "#app/features/projects/admin/project-intents";
import { projectImageHref } from "#app/features/projects/project-routes";
import { MAX_PROJECT_IMAGES } from "#app/features/projects/project-schema";
import { cn } from "#app/lib/cn";
import { ACCEPTED_IMAGE_TYPES, checkNewImages } from "#app/lib/image-checks";
import { IntentInput } from "#app/lib/intent";
import { MAX_IMAGE_ALT_TEXT_LENGTH } from "#app/lib/upload-limits";

type Photo = { id: string; altText: string | null };

type PhotosEditorProps = {
  photos: Photo[];
  /** The photo open in the side panel. */
  editedId: string | null;
  editHref: (photoId: string) => string;
  onClose: VoidFunction;
  submitting: boolean;
};

export function PhotosEditor({
  photos,
  editedId,
  editHref,
  onClose,
  submitting,
}: PhotosEditorProps) {
  const edited = photos.find(({ id }) => id === editedId);
  const adding = useAddPhotos(photos.length);
  const { dragging, dropTarget } = useAddedImages(adding.add);

  return (
    <section {...dropTarget} aria-label="Fotografije projekta" className="space-y-3">
      {photos.length === 0 ? (
        <AddPhotos photos={adding} highlighted={dragging} />
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
          {photos.map((photo, index) => (
            <PhotoTile
              key={photo.id}
              photo={photo}
              isCover={index === 0}
              editHref={editHref(photo.id)}
            />
          ))}
          {adding.slots > 0 ? (
            <li className="min-w-0">
              <AddPhotos photos={adding} highlighted={dragging} />
            </li>
          ) : null}
        </ul>
      )}
      <ImageRefusals refusals={adding.refusals} />
      {photos.length > 0 ? (
        <p className="text-muted-foreground text-xs">
          {adding.slots > 0
            ? FORMATS
            : `Popunjeno je svih ${MAX_PROJECT_IMAGES} mjesta. Obrišite jednu fotografiju da dodate novu.`}{" "}
          Fotografije iz povezanih objava pojavljuju se u galeriji same.
        </p>
      ) : null}

      <EditorSheet open={edited !== undefined} onClose={onClose} title="Uredi fotografiju">
        {edited ? (
          <PhotoForm photo={edited} isCover={edited === photos[0]} submitting={submitting} />
        ) : null}
      </EditorSheet>
    </section>
  );
}

function PhotoTile({
  photo,
  isCover,
  editHref,
}: {
  photo: Photo;
  isCover: boolean;
  editHref: string;
}) {
  return (
    <li className="min-w-0">
      <div className="relative">
        <img
          src={projectImageHref(photo.id)}
          alt={photo.altText ?? ""}
          loading="lazy"
          className="bg-muted aspect-4/3 w-full rounded-xl object-cover"
        />
        {isCover ? (
          <span className="bg-background/95 text-foreground absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm">
            Naslovna
          </span>
        ) : null}
        <Button
          asChild
          variant="outline"
          className="absolute top-2 right-2 size-11 rounded-full"
          aria-label={`Uredi fotografiju${photo.altText ? `: ${photo.altText}` : " bez opisa"}`}
        >
          <Link to={editHref} preventScrollReset>
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
      <p className={cn("mt-2 truncate text-sm", !photo.altText && "text-muted-foreground")}>
        {photo.altText ?? "Bez opisa"}
      </p>
    </li>
  );
}

function PhotoForm({
  photo,
  isCover,
  submitting,
}: {
  photo: Photo;
  isCover: boolean;
  submitting: boolean;
}) {
  const fetcher = useFetcher();
  const pending = submitting || fetcher.state !== "idle";
  const altId = `photo-alt-${photo.id}`;
  const submit = (intent: string) =>
    void fetcher.submit({ intent, id: photo.id }, { method: "post" });

  return (
    <div className="space-y-6 overflow-y-auto p-5">
      <img
        src={projectImageHref(photo.id)}
        alt=""
        className="bg-muted max-h-80 w-full rounded-xl object-contain"
      />

      <EditorForm method="post" className="space-y-2">
        <IntentInput intent={PhotoIntents.Describe} />
        <Label htmlFor={altId}>Opis slike</Label>
        <Textarea
          id={altId}
          name={`imageAltText:${photo.id}`}
          defaultValue={photo.altText ?? ""}
          maxLength={MAX_IMAGE_ALT_TEXT_LENGTH}
          rows={3}
          aria-describedby={`${altId}-hint`}
        />
        <p id={`${altId}-hint`} className="text-muted-foreground text-xs">
          Jedna rečenica o tome šta se vidi, i za ljude koji sliku ne vide.
        </p>
        <Button type="submit" className="min-h-11" disabled={pending}>
          Sačuvaj opis
        </Button>
      </EditorForm>

      <div className="border-border flex flex-wrap justify-between gap-2 border-t pt-4">
        {isCover ? (
          <p className="text-muted-foreground flex min-h-11 items-center text-sm">
            Ovo je naslovna fotografija.
          </p>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={() => submit(PhotoIntents.MakeCover)}
          >
            <Star className="h-4 w-4" aria-hidden="true" />
            Postavi kao naslovnu
          </Button>
        )}
        <ConfirmAction
          title="Obrisati fotografiju?"
          description="Fotografija će biti trajno uklonjena iz projekta."
          confirmLabel="Obriši fotografiju"
          onConfirm={() => submit(PhotoIntents.Delete)}
        >
          <Button type="button" variant="remove" disabled={pending} className="min-h-11">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Obriši
          </Button>
        </ConfirmAction>
      </div>
    </div>
  );
}

/** Photos are saved as soon as they are chosen, dropped, or pasted. */
function useAddPhotos(savedCount: number) {
  const fetcher = useFetcher<{ error?: string }>();
  const [refusals, setRefusals] = useState<string[]>([]);
  const pending = fetcher.state !== "idle";
  const slots = MAX_PROJECT_IMAGES - savedCount;

  const add = (files: File[]) => {
    const checked = checkNewImages(files, {
      kept: [],
      slots,
      fullMessage: `Projekat može imati najviše ${MAX_PROJECT_IMAGES} fotografija.`,
    });

    setRefusals(checked.refusals);
    if (checked.accepted.length === 0) return;

    const body = new FormData();

    body.append("intent", PhotoIntents.Add);
    for (const file of checked.accepted) body.append("images", file);
    void fetcher.submit(body, { method: "post", encType: "multipart/form-data" });
  };

  return {
    slots,
    pending,
    add: !pending && slots > 0 ? add : null,
    refusals: fetcher.data?.error ? [...refusals, fetcher.data.error] : refusals,
  };
}

const FORMATS = "JPEG, PNG ili WebP, do 15 MB. Na računaru ih možete i prevući ili zalijepiti.";

function AddPhotos({
  photos: { slots, pending, add },
  highlighted,
}: {
  photos: ReturnType<typeof useAddPhotos>;
  highlighted: boolean;
}) {
  const empty = slots === MAX_PROJECT_IMAGES;

  return (
    <>
      <input
        id="project-photos"
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        multiple
        disabled={!add}
        className="peer sr-only"
        onChange={(event) => {
          add?.([...(event.currentTarget.files ?? [])]);
          event.currentTarget.value = "";
        }}
      />
      <ImageDropzone
        htmlFor="project-photos"
        title={pending ? "Dodavanje…" : empty ? "Dodajte prve fotografije" : "Dodaj fotografije"}
        highlighted={highlighted}
        className={empty ? "min-h-72" : "aspect-4/3 w-full"}
      >
        {empty
          ? `Prva postaje naslovna i prikazuje se na kartici projekta. ${FORMATS}`
          : `Još ${slots} od ${MAX_PROJECT_IMAGES}`}
      </ImageDropzone>
    </>
  );
}
