import { useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { motion } from "motion/react";
import { Dialog } from "radix-ui";

import { GalleryPhoto } from "#app/components/media/gallery-photo";
import { motionTransitions } from "#app/lib/motion";

export type LightboxItem =
  | { kind: "image"; key: string; src: string; alt: string; caption: string | null }
  | { kind: "video"; key: string; embedUrl: string; title: string };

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

type Lightbox = {
  open: (index: number, opener: HTMLButtonElement) => void;
  /** Render once beside the thumbnails. */
  lightbox: ReactNode;
};

/** Full-screen viewing for a set of photos and videos. Closing returns focus to the opener. */
export function useLightbox(items: LightboxItem[]): Lightbox {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  const move = (step: -1 | 1) =>
    setActiveIndex((current) =>
      current === null ? current : (current + step + items.length) % items.length,
    );

  return {
    open: (index, opener) => {
      openerRef.current = opener;
      setActiveIndex(index);
    },
    lightbox:
      activeIndex === null ? null : (
        <MediaLightbox
          items={items}
          activeIndex={activeIndex}
          openerRef={openerRef}
          onClose={() => setActiveIndex(null)}
          onPrevious={() => move(-1)}
          onNext={() => move(1)}
        />
      ),
  };
}

type MediaLightboxProps = {
  items: LightboxItem[];
  activeIndex: number;
  openerRef: RefObject<HTMLButtonElement | null>;
  onClose: VoidFunction;
  onPrevious: VoidFunction;
  onNext: VoidFunction;
};

function MediaLightbox({
  items,
  activeIndex,
  openerRef,
  onClose,
  onPrevious,
  onNext,
}: MediaLightboxProps) {
  const item = items[activeIndex];

  if (!item) return null;

  const canNavigate = items.length > 1;
  const caption = item.kind === "image" ? item.caption : null;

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
            // The transparent borders keep the buttons out of the notch when a phone lies on its side.
            className="text-lightbox-foreground fixed inset-0 z-10000 overflow-hidden overscroll-none border-r-[length:env(safe-area-inset-right)] border-l-[length:env(safe-area-inset-left)] border-transparent p-3 sm:p-6"
            onClick={(event) => {
              if (event.target === event.currentTarget) onClose();
            }}
          >
            <Dialog.Title className="sr-only">{KIND_LABELS[item.kind].title}</Dialog.Title>
            <LightboxHeader kind={item.kind} position={activeIndex + 1} total={items.length} />

            <div className="flex h-full items-center justify-center px-0 pt-14 pb-10 sm:px-12">
              {item.kind === "image" ? (
                <GalleryPhoto
                  key={item.key}
                  src={item.src}
                  alt={item.alt}
                  onPrevious={onPrevious}
                  onNext={onNext}
                  onClose={onClose}
                />
              ) : (
                <VideoPlayer key={item.key} embedUrl={item.embedUrl} title={item.title} />
              )}
            </div>

            {canNavigate ? (
              <LightboxNavigation items={items} onPrevious={onPrevious} onNext={onNext} />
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
  kind: LightboxItem["kind"];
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

function VideoPlayer({ embedUrl, title }: { embedUrl: string; title: string }) {
  return (
    <iframe
      src={embedUrl}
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
  items,
  onPrevious,
  onNext,
}: Pick<MediaLightboxProps, "items" | "onPrevious" | "onNext">) {
  const allImages = items.every((item) => item.kind === "image");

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
