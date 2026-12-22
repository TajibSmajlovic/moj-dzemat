import * as React from "react";

import type { EmblaCarouselType, EmblaOptionsType, EmblaPluginType } from "embla-carousel";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { Button } from "#app/components/ui/button";
import { cn } from "#app/lib/cn";

/**
 * shadcn/ui-style Carousel built on top of embla-carousel. Exposed as
 * composable primitives so a caller can mix and match `<CarouselPrevious>`,
 * `<CarouselNext>`, and custom controls. Embla's instance events fire outside
 * React's render cycle, so scroll availability is read through
 * `useSyncExternalStore` subscribed to those events.
 */

type CarouselApi = EmblaCarouselType;
type CarouselOptions = EmblaOptionsType;
type CarouselPlugin = EmblaPluginType[];

type CarouselProps = {
  opts?: CarouselOptions;
  plugins?: CarouselPlugin;
  orientation?: "horizontal" | "vertical";
  setApi?: (api: CarouselApi) => void;
};

type CarouselContextValue = {
  carouselRef: ReturnType<typeof useEmblaCarousel>[0];
  api: CarouselApi | undefined;
  scrollPrev: VoidFunction;
  scrollNext: VoidFunction;
  canScrollPrev: boolean;
  canScrollNext: boolean;
  orientation: "horizontal" | "vertical";
  opts?: CarouselOptions;
};

const CarouselContext = React.createContext<CarouselContextValue | null>(null);

function useCarousel(): CarouselContextValue {
  const context = React.use(CarouselContext);

  if (!context) {
    throw new Error("useCarousel must be used within a <Carousel />");
  }

  return context;
}

function Carousel({
  orientation = "horizontal",
  opts,
  setApi,
  plugins,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & CarouselProps) {
  const [carouselRef, api] = useEmblaCarousel(
    { ...opts, axis: orientation === "horizontal" ? "x" : "y" },
    plugins,
  );

  const { canScrollPrev, canScrollNext } = useScrollAvailability(api);
  const scrollPrev = React.useCallback(() => api?.scrollPrev(), [api]);
  const scrollNext = React.useCallback(() => api?.scrollNext(), [api]);

  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (!api || !isArrowKey(event.key)) return;

      event.preventDefault();
      api.plugins().autoplay?.stop();
      scrollWithKeyboard(api, event.key, event.target);
    },
    [api],
  );

  React.useEffect(() => {
    if (!api || !setApi) return;
    setApi(api);
  }, [api, setApi]);

  return (
    <CarouselContext
      value={{
        carouselRef,
        api,
        scrollPrev,
        scrollNext,
        canScrollPrev,
        canScrollNext,
        orientation,
        opts,
      }}
    >
      <div
        onKeyDownCapture={handleKeyDown}
        className={cn("relative", className)}
        role="region"
        aria-roledescription="carousel"
        {...props}
      >
        {children}
      </div>
    </CarouselContext>
  );
}

function useScrollAvailability(api: CarouselApi | undefined) {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      if (!api) return () => undefined;
      api.on("reInit", onChange);
      api.on("select", onChange);

      return () => {
        api.off("select", onChange);
        api.off("reInit", onChange);
      };
    },
    [api],
  );
  const canScrollPrev = React.useSyncExternalStore(
    subscribe,
    () => api?.canScrollPrev() ?? false,
    () => false,
  );
  const canScrollNext = React.useSyncExternalStore(
    subscribe,
    () => api?.canScrollNext() ?? false,
    () => false,
  );

  return { canScrollPrev, canScrollNext };
}

type ArrowKey = "ArrowLeft" | "ArrowRight";

function isArrowKey(key: string): key is ArrowKey {
  return key === "ArrowLeft" || key === "ArrowRight";
}

/** Moves one slide. Focus inside the old slide goes to the new one, not out of view. */
function scrollWithKeyboard(api: CarouselApi, key: ArrowKey, target: EventTarget): void {
  const currentSlide = () => api.slideNodes()[api.selectedScrollSnap()];
  const movesFocus = target instanceof Node && currentSlide()?.contains(target);

  if (key === "ArrowLeft") api.scrollPrev();
  else api.scrollNext();

  if (movesFocus) {
    currentSlide()
      ?.querySelector<HTMLElement>("a[href], button:enabled")
      ?.focus({ preventScroll: true });
  }
}

function CarouselContent({ className, ...props }: React.ComponentProps<"div">) {
  const { carouselRef, orientation } = useCarousel();

  return (
    <div ref={carouselRef} className="overflow-hidden rounded-2xl">
      <div
        className={cn("flex", orientation === "horizontal" ? "-ml-4" : "-mt-4 flex-col", className)}
        {...props}
      />
    </div>
  );
}

function CarouselItem({ className, ...props }: React.ComponentProps<"div">) {
  const { orientation } = useCarousel();

  return (
    <div
      role="group"
      aria-roledescription="slide"
      className={cn(
        "min-w-0 shrink-0 grow-0 basis-full",
        orientation === "horizontal" ? "pl-4" : "pt-4",
        className,
      )}
      {...props}
    />
  );
}

function CarouselPrevious(props: React.ComponentProps<typeof Button>) {
  const { scrollPrev, canScrollPrev } = useCarousel();

  return (
    <CarouselButton disabled={!canScrollPrev} onClick={scrollPrev} {...props}>
      <ArrowLeft className="h-4 w-4" />
      <span className="sr-only">Prethodni slajd</span>
    </CarouselButton>
  );
}

function CarouselNext(props: React.ComponentProps<typeof Button>) {
  const { scrollNext, canScrollNext } = useCarousel();

  return (
    <CarouselButton disabled={!canScrollNext} onClick={scrollNext} {...props}>
      <ArrowRight className="h-4 w-4" />
      <span className="sr-only">Sljedeći slajd</span>
    </CarouselButton>
  );
}

function CarouselButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  const { orientation } = useCarousel();

  return (
    <Button
      variant="outline"
      size="icon"
      className={cn("size-11 rounded-full", orientation === "vertical" && "rotate-90", className)}
      {...props}
    />
  );
}

export { useCarousel, Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious };
