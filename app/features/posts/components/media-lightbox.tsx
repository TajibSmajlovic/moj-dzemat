import type { KeyboardEvent, RefObject } from "react";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { motion } from "motion/react";
import { Dialog } from "radix-ui";

import { GalleryPhoto } from "#app/features/posts/components/gallery-photo";
import { formatImageAlt, type MediaItem } from "#app/features/posts/post-media";
import { postImageHref } from "#app/features/posts/post-routes";
import { youtubeEmbedUrl } from "#app/features/posts/post-video";
import { motionTransitions } from "#app/lib/motion";

const KIND_LABELS = {
  image: {
    counter: "Slika",
    title: "Pregled slike preko cijelog ekrana",
    close: "Zatvori prikaz slike",
  },
  video: {
    counter: "Video",
    title: "Pregled videa preko cijelog ekrana",
    close: "Zatvori prikaz videa",
  },
};

type MediaLightboxProps = {
  media: MediaItem[];
  activeIndex: number;
  fallbackAlt: string;
  openerRef: RefObject<HTMLButtonElement | null>;
  onClose: VoidFunction;
  onPrevious: VoidFunction;
  onNext: VoidFunction;
};

export function MediaLightbox({
  media,
  activeIndex,
  fallbackAlt,
  openerRef,
  onClose,
  onPrevious,
  onNext,
}: MediaLightboxProps) {
  const item = media[activeIndex];

  if (!item) return null;

  const canNavigate = media.length > 1;
  const caption = item.kind === "image" ? item.image.altText : null;

  const navigateWithArrows = (event: KeyboardEvent) => {
    const navigate = { ArrowLeft: onPrevious, ArrowRight: onNext }[event.key];

    if (!canNavigate || !navigate) return;
    event.preventDefault();
    navigate();
  };

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="bg-lightbox/95 fixed inset-0 z-10000 backdrop-blur-md" />
        <Dialog.Content
          asChild
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            openerRef.current?.focus();
          }}
          onKeyDown={navigateWithArrows}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={motionTransitions.lightbox}
            className="text-lightbox-foreground fixed inset-0 z-10000 overflow-hidden overscroll-none p-3 sm:p-6"
            onClick={(event) => {
              if (event.target === event.currentTarget) onClose();
            }}
          >
            <Dialog.Title className="sr-only">{KIND_LABELS[item.kind].title}</Dialog.Title>
            <LightboxHeader kind={item.kind} position={activeIndex + 1} total={media.length} />

            <div className="flex h-full items-center justify-center px-0 pt-14 pb-10 sm:px-12">
              {item.kind === "image" ? (
                <GalleryPhoto
                  key={item.image.id}
                  src={postImageHref(item.image.id)}
                  alt={formatImageAlt(item.image, activeIndex, fallbackAlt)}
                  onPrevious={onPrevious}
                  onNext={onNext}
                  onClose={onClose}
                />
              ) : (
                <VideoPlayer key={item.videoId} videoId={item.videoId} title={fallbackAlt} />
              )}
            </div>

            {canNavigate ? (
              <LightboxNavigation media={media} onPrevious={onPrevious} onNext={onNext} />
            ) : null}

            {caption ? (
              <p className="text-lightbox-foreground/80 absolute inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] line-clamp-2 text-center text-sm">
                {caption}
              </p>
            ) : null}
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function LightboxHeader({
  kind,
  position,
  total,
}: {
  kind: MediaItem["kind"];
  position: number;
  total: number;
}) {
  return (
    <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-3 py-3 sm:px-6 sm:py-5">
      <div className="border-lightbox-foreground/15 bg-lightbox-foreground/10 text-lightbox-foreground/85 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm backdrop-blur-md sm:text-sm">
        {KIND_LABELS[kind].counter} {position}
        {total > 1 ? ` od ${total}` : null}
      </div>

      <Dialog.Close asChild>
        <button
          type="button"
          aria-label={KIND_LABELS[kind].close}
          className="border-lightbox-foreground/15 bg-lightbox-foreground/10 text-lightbox-foreground/90 hover:bg-lightbox-foreground/20 focus-visible:ring-ring focus-visible:ring-offset-lightbox inline-flex size-11 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </Dialog.Close>
    </div>
  );
}

function VideoPlayer({ videoId, title }: { videoId: string; title: string }) {
  return (
    <iframe
      src={youtubeEmbedUrl(videoId, { autoplay: true })}
      title={title}
      className="ring-lightbox-foreground/10 aspect-video max-h-full w-full max-w-4xl rounded-lg shadow-[0_24px_80px_rgba(0,0,0,0.45)] ring-1"
      allow="autoplay; encrypted-media; picture-in-picture; web-share"
      allowFullScreen
      // YouTube's player does not load with an opaque origin. It keeps its own
      // cross-origin origin, so it still cannot reach this page.
      // eslint-disable-next-line @eslint-react/dom-no-unsafe-iframe-sandbox -- cross-origin embed, see above
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
    />
  );
}

function LightboxNavigation({
  media,
  onPrevious,
  onNext,
}: Pick<MediaLightboxProps, "media" | "onPrevious" | "onNext">) {
  const allImages = media.every((item) => item.kind === "image");

  return (
    <>
      <LightboxNavButton
        label={allImages ? "Prethodna slika" : "Prethodni medij"}
        direction="previous"
        onClick={onPrevious}
      />
      <LightboxNavButton
        label={allImages ? "Sljedeća slika" : "Sljedeći medij"}
        direction="next"
        onClick={onNext}
      />
    </>
  );
}

function LightboxNavButton({
  label,
  direction,
  onClick,
}: {
  label: string;
  direction: "previous" | "next";
  onClick: VoidFunction;
}) {
  const Icon = direction === "previous" ? ChevronLeft : ChevronRight;

  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`border-lightbox-foreground/15 bg-lightbox-foreground/10 text-lightbox-foreground/90 hover:bg-lightbox-foreground/20 focus-visible:ring-ring focus-visible:ring-offset-lightbox absolute top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
        direction === "previous" ? "left-3 sm:left-5" : "right-3 sm:right-5"
      }`}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
