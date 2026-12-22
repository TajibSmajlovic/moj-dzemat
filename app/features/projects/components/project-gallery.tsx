import { useLightbox } from "#app/components/media/media-lightbox";

export type GalleryImage = { id: string; src: string; altText: string | null; title: string };

export function ProjectGallery({ images }: { images: GalleryImage[] }) {
  const { open, lightbox } = useLightbox(
    images.map((image) => ({
      kind: "image" as const,
      key: image.id,
      src: image.src,
      alt: image.altText ?? image.title,
      caption: image.altText ?? image.title,
    })),
  );

  return (
    <>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
        {images.map((image, index) => (
          <li key={image.id}>
            <button
              type="button"
              aria-label={`Otvori sliku ${index + 1}: ${image.altText ?? image.title}`}
              onClick={(event) => open(index, event.currentTarget)}
              className="focus-visible:ring-ring block w-full cursor-zoom-in overflow-hidden rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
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
        ))}
      </ul>
      {lightbox}
    </>
  );
}
