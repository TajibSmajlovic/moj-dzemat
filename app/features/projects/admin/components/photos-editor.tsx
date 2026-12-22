import { useState } from "react";
import { useFetcher } from "react-router";

import { ImagePlus, Star, Trash2 } from "lucide-react";

import { Button } from "#app/components/ui/button";
import { ConfirmAction } from "#app/components/ui/confirm-action";
import { Label } from "#app/components/ui/label";
import { useFetcherToast } from "#app/components/ui/sonner";
import { Textarea } from "#app/components/ui/textarea";
import { PhotoIntents } from "#app/features/projects/admin/project-intents";
import { projectImageHref } from "#app/features/projects/project-routes";
import { MAX_PROJECT_IMAGES } from "#app/features/projects/project-schema";
import { ACCEPTED_IMAGE_TYPES, checkNewImages } from "#app/lib/image-checks";
import { IntentInput } from "#app/lib/intent";
import { MAX_IMAGE_ALT_TEXT_LENGTH } from "#app/lib/upload-limits";

type Photo = { id: string; altText: string | null };

export function PhotosEditor({ photos }: { photos: Photo[] }) {
  return (
    <div className="space-y-6">
      <AddPhotos savedCount={photos.length} />

      {photos.length > 0 ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-4">
          {photos.map((photo, index) => (
            <PhotoCard key={photo.id} photo={photo} isCover={index === 0} />
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Photos are saved as soon as they are chosen; a refused file says why. */
function AddPhotos({ savedCount }: { savedCount: number }) {
  const fetcher = useFetcher<{ error?: string }>();
  const [refusals, setRefusals] = useState<string[]>([]);
  const pending = fetcher.state !== "idle";
  const full = savedCount >= MAX_PROJECT_IMAGES;

  useFetcherToast(fetcher);

  const add = (files: File[]) => {
    const checked = checkNewImages(files, {
      kept: [],
      slots: MAX_PROJECT_IMAGES - savedCount,
      fullMessage: `Projekat može imati najviše ${MAX_PROJECT_IMAGES} fotografija.`,
    });

    setRefusals(checked.refusals);
    if (checked.accepted.length === 0) return;

    const body = new FormData();

    body.append("intent", PhotoIntents.Add);
    for (const file of checked.accepted) body.append("images", file);
    void fetcher.submit(body, { method: "post", encType: "multipart/form-data" });
  };

  const problems = fetcher.data?.error ? [...refusals, fetcher.data.error] : refusals;

  return (
    <section aria-label="Dodavanje fotografija" className="space-y-2">
      <input
        id="project-photos"
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        multiple
        disabled={full || pending}
        className="peer sr-only"
        onChange={(event) => {
          add([...(event.currentTarget.files ?? [])]);
          event.currentTarget.value = "";
        }}
      />
      <label
        htmlFor="project-photos"
        className="border-border hover:bg-accent peer-focus-visible:ring-ring/50 peer-focus-visible:border-ring flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-3 text-sm font-medium peer-focus-visible:ring-[3px] peer-disabled:cursor-not-allowed peer-disabled:opacity-60"
      >
        <ImagePlus className="h-5 w-5" aria-hidden="true" />
        {pending ? "Dodavanje…" : "Dodaj fotografije"}
      </label>
      <p className="text-muted-foreground text-xs">
        {savedCount}/{MAX_PROJECT_IMAGES}. Prva fotografija je naslovna. Fotografije iz povezanih
        objava se u galeriji prikazuju same.
      </p>
      <div aria-live="polite">
        {problems.length > 0 ? (
          <ul className="text-destructive space-y-1 text-xs">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}

function PhotoCard({ photo, isCover }: { photo: Photo; isCover: boolean }) {
  const fetcher = useFetcher();
  const pending = fetcher.state !== "idle";
  const altId = `photo-alt-${photo.id}`;

  useFetcherToast(fetcher);

  const submit = (intent: string) =>
    void fetcher.submit({ intent, id: photo.id }, { method: "post" });

  return (
    <li className="border-border bg-card overflow-hidden rounded-xl border">
      <div className="relative">
        <img
          src={projectImageHref(photo.id)}
          alt={photo.altText ?? ""}
          loading="lazy"
          className="aspect-video w-full object-cover"
        />
        {isCover ? (
          <span className="bg-background/95 text-foreground absolute top-2 left-2 rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm">
            Naslovna
          </span>
        ) : null}
      </div>

      <div className="space-y-3 p-3">
        <fetcher.Form method="post" className="space-y-1.5">
          <IntentInput intent={PhotoIntents.Describe} />
          <Label htmlFor={altId} className="text-xs">
            Opis slike
          </Label>
          <Textarea
            id={altId}
            name={`imageAltText:${photo.id}`}
            defaultValue={photo.altText ?? ""}
            maxLength={MAX_IMAGE_ALT_TEXT_LENGTH}
            rows={2}
            className="resize-none text-sm"
          />
          <Button type="submit" variant="outline" size="sm" className="min-h-10" disabled={pending}>
            Sačuvaj opis
          </Button>
        </fetcher.Form>

        <div className="border-border/60 flex flex-wrap justify-between gap-2 border-t pt-2">
          {isCover ? null : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-10"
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
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending}
              className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 ml-auto min-h-10"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Obriši
            </Button>
          </ConfirmAction>
        </div>
      </div>
    </li>
  );
}
