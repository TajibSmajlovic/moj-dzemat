import { useEffect, useRef, useState } from "react";

import { ZoomIn, ZoomOut } from "lucide-react";
import { motion, type PanInfo } from "motion/react";

import { motionTransitions } from "#app/lib/motion";

type GalleryPhotoProps = {
  src: string;
  alt: string;
  onNext: VoidFunction;
  onPrevious: VoidFunction;
  onClose: VoidFunction;
};

export function GalleryPhoto({ src, alt, onNext, onPrevious, onClose }: GalleryPhotoProps) {
  const [zoomed, setZoomed] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (zoomed) viewportRef.current?.focus({ preventScroll: true });
  }, [zoomed]);

  const Zoom = zoomed ? ZoomOut : ZoomIn;
  const toggle = () => setZoomed((value) => !value);

  function swipe(_event: PointerEvent, { offset: { x, y } }: PanInfo) {
    if (zoomed || (window.visualViewport?.scale ?? 1) > 1) return;

    if (Math.abs(y) > Math.abs(x)) {
      if (y > 80) onClose();

      return;
    }

    if (x > 56) onPrevious();
    if (x < -56) onNext();
  }

  if (status === "error") return <p role="status">Slika nije dostupna.</p>;

  return (
    <>
      <button
        type="button"
        aria-label={zoomed ? "Smanji sliku" : "Povećaj sliku"}
        disabled={status !== "ready"}
        className="bg-lightbox-foreground/10 hover:bg-lightbox-foreground/20 focus-visible:ring-ring border-lightbox-foreground/15 absolute top-3 right-16 z-30 grid size-11 place-items-center rounded-full border focus-visible:ring-2 sm:top-5 sm:right-20"
        onClick={toggle}
      >
        <Zoom className="size-5" aria-hidden="true" />
      </button>
      {status === "loading" ? (
        <span role="status" className="absolute">
          Učitavanje slike…
        </span>
      ) : null}
      <div
        ref={viewportRef}
        tabIndex={zoomed ? 0 : undefined}
        role={zoomed ? "region" : undefined}
        aria-label={zoomed ? "Uvećana slika" : undefined}
        onKeyDown={(event) => {
          if (zoomed && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
            event.stopPropagation();
          }
        }}
        className={
          zoomed
            ? "focus-visible:ring-ring size-full overflow-auto overscroll-contain focus-visible:ring-2"
            : "flex size-full items-center justify-center"
        }
      >
        <motion.img
          src={src}
          alt={alt}
          draggable={false}
          onLoad={() => setStatus("ready")}
          onError={() => setStatus("error")}
          onDoubleClick={toggle}
          onPanEnd={zoomed ? undefined : swipe}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={motionTransitions.lightbox}
          className={
            zoomed
              ? "w-[200%] max-w-none cursor-zoom-out"
              : "size-full cursor-zoom-in touch-pinch-zoom rounded-lg object-contain select-none"
          }
        />
      </div>
    </>
  );
}
