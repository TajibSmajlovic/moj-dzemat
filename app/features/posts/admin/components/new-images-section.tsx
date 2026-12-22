import { useEffect, useRef, type ReactNode } from "react";

import { ImagePlus, X } from "lucide-react";

import { ImageDropzone, ImageRefusals } from "#app/components/media/image-dropzone";
import { useAddedImages } from "#app/components/media/use-added-images";
import { Button } from "#app/components/ui/button";
import { Label } from "#app/components/ui/label";
import { Textarea } from "#app/components/ui/textarea";
import { FromImageNote } from "#app/features/posts/admin/components/from-image-note";
import type { NewImage } from "#app/features/posts/admin/post-draft";
import { MAX_IMAGES_PER_POST } from "#app/features/posts/post-schema";
import { cn } from "#app/lib/cn";
import { ACCEPTED_IMAGE_TYPES } from "#app/lib/image-checks";
import { MAX_IMAGE_ALT_TEXT_LENGTH } from "#app/lib/upload-limits";

const INPUT_ID = "post-new-images";

type NewImagesSectionProps = {
  variant: "obituary" | "standard";
  newImages: NewImage[];
  /** Saved images on the edit page; they use up slots too. */
  savedImages?: ReactNode;
  savedCount: number;
  refusals: string[];
  /** Reading status of the obituary photo, announced as it changes. */
  status: string | null;
  onAdd: (files: File[]) => void;
  onRemove: (key: string) => void;
  onDescriptionChange: (key: string, value: string) => void;
  /** Reading status or actions shown under a new image. */
  renderReading?: (image: NewImage) => ReactNode;
};

/**
   Photos for the post. Added photos accumulate up to the limit, from the
   file picker, a dropped file, or a pasted image. One file input carries
   them all to the server: it stays mounted and its file list is rebuilt
   from the list shown here.
 */
export function NewImagesSection({
  variant,
  newImages,
  savedImages,
  savedCount,
  refusals,
  status,
  onAdd,
  onRemove,
  onDescriptionChange,
  renderReading,
}: NewImagesSectionProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const usedSlots = savedCount + newImages.length;
  const canAddMore = usedSlots < MAX_IMAGES_PER_POST;
  const obituary = variant === "obituary";

  useEffect(() => {
    const input = inputRef.current;

    if (!input) return;

    const files = new DataTransfer();

    // A rejected selection also replaces the native file list, even if previews stay unchanged.
    for (const image of newImages) files.items.add(image.file);
    input.files = files.files;
  }, [newImages, refusals]);

  const { dragging, dropTarget } = useAddedImages(canAddMore ? onAdd : null);

  return (
    <section
      aria-labelledby="post-images-heading"
      {...dropTarget}
      className={cn(
        "border-border space-y-3 rounded-md border p-4 transition-colors",
        dragging && "border-primary bg-primary/5",
      )}
    >
      <header className="flex items-center justify-between gap-3">
        <h3 id="post-images-heading" className="font-display text-sm font-semibold">
          {obituary ? "Fotografija smrtovnice" : "Slike"}
        </h3>
        <span className="text-muted-foreground text-xs">
          {usedSlots}/{MAX_IMAGES_PER_POST} · nije obavezno
        </span>
      </header>

      {savedImages}

      <input
        ref={inputRef}
        id={INPUT_ID}
        type="file"
        name="images"
        accept={ACCEPTED_IMAGE_TYPES}
        multiple
        tabIndex={canAddMore ? undefined : -1}
        onChange={(event) => {
          // Copy before the effect above replaces the input's list with the full set.
          onAdd([...(event.currentTarget.files ?? [])]);
        }}
        className="peer sr-only"
      />

      {newImages.length > 0 ? (
        <ul
          className={cn(
            "grid gap-3",
            obituary
              ? "grid-cols-1"
              : "grid-cols-[repeat(auto-fill,minmax(min(100%,13.5rem),1fr))]",
          )}
        >
          {newImages.map((image, index) => (
            <NewImageCard
              key={image.key}
              image={image}
              index={index}
              large={obituary && index === 0}
              onRemove={() => onRemove(image.key)}
              onDescriptionChange={(value) => onDescriptionChange(image.key, value)}
              reading={renderReading?.(image)}
            />
          ))}
        </ul>
      ) : null}

      <p aria-live="polite" className="text-foreground text-sm font-medium empty:hidden">
        {status}
      </p>

      {canAddMore ? (
        <AddImagesLabel emphasized={obituary && newImages.length === 0} obituary={obituary} />
      ) : (
        <p className="text-muted-foreground text-xs">
          Dosegli ste maksimum od {MAX_IMAGES_PER_POST} slike. Uklonite jednu prije dodavanja nove.
        </p>
      )}

      <ImageRefusals refusals={refusals} />
    </section>
  );
}

function AddImagesLabel({ emphasized, obituary }: { emphasized: boolean; obituary: boolean }) {
  if (emphasized) {
    return (
      <ImageDropzone htmlFor={INPUT_ID} title="Dodajte fotografiju smrtovnice" className="min-h-48">
        Ime, adresa objave i opis slike popune se sa fotografije. Na računaru je možete i prevući
        ovdje ili zalijepiti.
      </ImageDropzone>
    );
  }

  // The label stays a sibling of the input: peer-focus-visible needs that.
  return (
    <>
      <label
        htmlFor={INPUT_ID}
        className="border-input bg-background hover:bg-accent peer-focus-visible:ring-ring/50 peer-focus-visible:border-ring inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium shadow-xs transition-colors peer-focus-visible:ring-[3px]"
      >
        <ImagePlus className="h-4 w-4" aria-hidden="true" />
        {obituary ? "Dodajte još slika" : "Dodajte slike"}
      </label>
      <p className="text-muted-foreground text-xs">
        JPEG, PNG ili WebP, do 15 MB. Na računaru ih možete i prevući ili zalijepiti.
      </p>
    </>
  );
}

type NewImageCardProps = {
  image: NewImage;
  index: number;
  large: boolean;
  reading: ReactNode;
  onRemove: () => void;
  onDescriptionChange: (value: string) => void;
};

function NewImageCard({
  image,
  index,
  large,
  reading,
  onRemove,
  onDescriptionChange,
}: NewImageCardProps) {
  const descriptionId = `new-image-alt-${index}`;
  const noteId = `${descriptionId}-from-image`;
  const fromImage = image.description.origin === "image";

  return (
    <li className="border-border bg-card overflow-hidden rounded-xl border shadow-sm">
      <div
        className={cn(
          "bg-muted relative overflow-hidden",
          large ? "flex max-h-[28rem] justify-center" : "aspect-video",
        )}
      >
        <img
          src={image.previewUrl}
          alt={`Pregled slike ${image.file.name}`}
          className={cn("w-full", large ? "object-contain" : "h-full object-cover")}
        />
        <div className="bg-primary/90 text-primary-foreground absolute top-2 left-2 rounded-full px-2 py-0.5 text-[11px] font-medium">
          Nova slika
        </div>
      </div>

      <div className="border-border space-y-2 border-t px-3 py-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-foreground truncate text-sm font-medium">{image.file.name}</p>
            <p className="text-muted-foreground text-xs">{formatFileSize(image.file.size)}</p>
          </div>
          <Button
            type="button"
            variant="remove"
            size="sm"
            onClick={onRemove}
            aria-label={`Ukloni sliku ${image.file.name}`}
            className="shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Ukloni
          </Button>
        </div>

        {reading}

        <div className="space-y-1 text-left">
          <Label htmlFor={descriptionId} className="text-xs">
            Opis slike
          </Label>
          <Textarea
            id={descriptionId}
            name="newImageAltText"
            value={image.description.value}
            onChange={(event) => onDescriptionChange(event.currentTarget.value)}
            maxLength={MAX_IMAGE_ALT_TEXT_LENGTH}
            rows={2}
            placeholder="Kratak opis slike"
            aria-describedby={fromImage ? noteId : undefined}
            className="resize-none px-2 py-1.5 text-xs leading-relaxed"
          />
          {fromImage ? <FromImageNote id={noteId} /> : null}
        </div>
      </div>
    </li>
  );
}

function formatFileSize(bytes: number) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
  }

  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
