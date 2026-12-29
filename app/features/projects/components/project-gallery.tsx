import type { useLightbox } from "#app/components/media/media-lightbox";
import { ShowMore } from "#app/components/ui/show-more";

const VISIBLE_PHOTOS = 6;

export type GalleryImage = { id: string; src: string; altText: string | null; title: string };

type ProjectGalleryProps = {
  images: GalleryImage[];
  /** Place of the first image among all photos of the page. */
  firstIndex: number;
  onOpen: ReturnType<typeof useLightbox>["open"];
};

export function ProjectGallery({ images, firstIndex, onOpen }: ProjectGalleryProps) {
  const rest = images.slice(VISIBLE_PHOTOS);

  return (
    <>
      <PhotoGrid images={images.slice(0, VISIBLE_PHOTOS)} firstIndex={firstIndex} onOpen={onOpen} />
      {rest.length > 0 ? (
        <ShowMore label={`Prikaži još (${rest.length})`} variant="text">
          <div className="pt-2 sm:pt-3">
            <PhotoGrid images={rest} firstIndex={firstIndex + VISIBLE_PHOTOS} onOpen={onOpen} />
          </div>
        </ShowMore>
      ) : null}
    </>
  );
}

function PhotoGrid({ images, firstIndex, onOpen }: ProjectGalleryProps) {
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
      {images.map((image, position) => {
        const index = firstIndex + position;

        return (
          <li key={image.id}>
            <button
              type="button"
              aria-label={`Otvori sliku ${index + 1}: ${image.altText ?? image.title}`}
              onClick={(event) => onOpen(index, event.currentTarget)}
              className="focus-visible:ring-ring block w-full cursor-zoom-in overflow-hidden rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
            >
              <img
                src={image.src}
                alt=""
                loading="lazy"
                decoding="async"
                className="bg-muted aspect-square w-full object-cover"
              />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
