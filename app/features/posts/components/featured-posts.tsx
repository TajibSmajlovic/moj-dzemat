import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";

import Autoplay from "embla-carousel-autoplay";
import { Pause, Play, Star } from "lucide-react";
import { useReducedMotion } from "motion/react";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  useCarousel,
} from "#app/components/ui/carousel";
import { FeaturedHeroCard } from "#app/features/posts/components/featured-hero-card";
import type { PostCardData } from "#app/features/posts/post-card-data";

const panel = "featured-panel relative mb-6 w-full overflow-hidden rounded-2xl sm:mb-8";

export function FeaturedPosts({ posts }: { posts: PostCardData[] }) {
  const reduced = useReducedMotion();
  const autoplay = useMemo(() => Autoplay({ delay: 8000, playOnInit: false }), []);

  if (posts.length === 1 && posts[0]) {
    return (
      <section aria-label="Istaknuta objava" className={panel}>
        <FeaturedHeroCard post={posts[0]} />
      </section>
    );
  }

  return (
    <Carousel
      aria-label="Istaknute objave"
      opts={{ loop: true, duration: reduced ? 0 : 32 }}
      plugins={[autoplay]}
      className={panel}
    >
      <FeaturedControls total={posts.length} autoStart={!reduced} />
      <CarouselContent className="items-stretch">
        {posts.map((post, index) => (
          <CarouselItem
            key={post.slug}
            aria-label={`${index + 1} od ${posts.length}`}
            className="h-auto"
          >
            <FeaturedHeroCard grouped post={post} />
          </CarouselItem>
        ))}
      </CarouselContent>
    </Carousel>
  );
}

function FeaturedControls({ total, autoStart }: { total: number; autoStart: boolean }) {
  const { api } = useCarousel();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);

  // A resize reinitializes Embla and its plugins. Preserve the reader's choice.
  const resume = useEffectEvent(() => {
    if (playing) api?.plugins().autoplay?.play();
  });

  useEffect(() => {
    if (!api) return;
    const reinit = () => resume();
    const select = () => setIndex(api.selectedScrollSnap());
    let progress: Animation | undefined;

    const stop = () => {
      progress?.cancel();
      setPlaying(false);
    };

    const run = () => {
      const remaining = api.plugins().autoplay?.timeUntilNext();

      if (!remaining) return;
      setPlaying(true);
      progress?.cancel();
      progress = barRef.current?.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
        duration: remaining,
        fill: "forwards",
      });
    };

    select();
    api
      .on("reInit", reinit)
      .on("select", select)
      .on("autoplay:timerset", run)
      .on("autoplay:timerstopped", stop);

    const autoplay = api.plugins().autoplay;

    if (autoStart) autoplay?.play();
    else autoplay?.stop();

    return () => {
      progress?.cancel();
      api
        .off("reInit", reinit)
        .off("select", select)
        .off("autoplay:timerset", run)
        .off("autoplay:timerstopped", stop);
    };
  }, [api, autoStart]);
  const autoplay = api?.plugins().autoplay;
  const action = playing ? "Pauziraj automatsku izmjenu" : "Pokreni automatsku izmjenu";

  return (
    <>
      <div className="text-primary-foreground dark:text-foreground relative z-20 flex flex-wrap items-center justify-between gap-1 px-2 pt-1.5 sm:px-6 sm:pt-2">
        <span className="flex items-center gap-1 pl-1 text-[0.68rem] font-semibold tracking-wide uppercase sm:gap-2 sm:text-sm">
          <Star className="text-secondary size-3.5 fill-current" aria-hidden="true" />
          Istaknuto
        </span>
        <div
          className="ml-auto flex items-center text-xs whitespace-nowrap tabular-nums [&_button]:size-[clamp(44px,2.75rem,15vw)]"
          onFocus={(e) => {
            if (e.target.matches(":focus-visible")) autoplay?.stop();
          }}
        >
          <span className="mr-1">
            {index + 1} / {total}
          </span>
          <button
            type="button"
            className="hover:bg-primary-foreground/15 dark:hover:bg-foreground/15 grid size-11 place-items-center rounded-full"
            aria-label={action}
            onClick={() => (playing ? autoplay?.stop() : autoplay?.play())}
          >
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          </button>
          <CarouselPrevious
            variant="ghost"
            className="hover:bg-primary-foreground/15 dark:hover:bg-foreground/15 hover:text-inherit"
            onClick={() => {
              autoplay?.stop();
              api?.scrollPrev();
            }}
          />
          <CarouselNext
            variant="ghost"
            className="hover:bg-primary-foreground/15 dark:hover:bg-foreground/15 hover:text-inherit"
            onClick={() => {
              autoplay?.stop();
              api?.scrollNext();
            }}
          />
        </div>
      </div>
      <div
        aria-hidden="true"
        className="bg-primary-foreground/15 dark:bg-foreground/15 absolute inset-x-0 bottom-0 z-20 h-1 motion-reduce:hidden"
      >
        <div
          style={{ transform: "scaleX(0)" }}
          className="bg-secondary h-full origin-left"
          ref={barRef}
        />
      </div>
    </>
  );
}
