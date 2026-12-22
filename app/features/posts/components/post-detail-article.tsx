import { ViewTransition, useRef, useState } from "react";

import { Maximize2, Pin } from "lucide-react";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "#app/components/ui/carousel";
import { MediaLightbox } from "#app/features/posts/components/media-lightbox";
import { PostArticleJsonLd } from "#app/features/posts/components/post-article-json-ld";
import { PostEvents, type PostEventView } from "#app/features/posts/components/post-events";
import { PostTypeBadge } from "#app/features/posts/components/post-type-badge";
import { YouTubeFacade } from "#app/features/posts/components/youtube-facade";
import {
  buildMedia,
  formatImageAlt,
  type MediaItem,
  type PostImage,
  type PostVideo,
} from "#app/features/posts/post-media";
import { postImageHref } from "#app/features/posts/post-routes";
import type { PostTypeValue } from "#app/features/posts/post-type";
import { formatDateLong, toIsoDate } from "#app/lib/date";

type PostDetailPost = {
  slug: string;
  title: string;
  body: string;
  type: PostTypeValue;
  publishedAt: Date | string;
  updatedAt: Date | string;
  pinned: boolean;
  images: PostImage[];
  videos: PostVideo[];
  events: PostEventView[];
};

type PostDetailArticleProps = {
  post: PostDetailPost;
  siteUrl?: string;
  showPinnedBadge?: boolean;
  showStructuredData?: boolean;
};

export function PostDetailArticle({
  post,
  siteUrl,
  showPinnedBadge = false,
  showStructuredData = false,
}: PostDetailArticleProps) {
  // `body` is stored already sanitised by `sanitizePostBody` at write
  // time, so the renderer trusts the value as-is.
  const bodyHtml = post.body;
  const media = buildMedia(post);

  return (
    <>
      <PostArticleJsonLd enabled={showStructuredData} post={post} siteUrl={siteUrl} />

      <article>
        <h1 className="font-display text-foreground mt-3 mb-3 text-2xl leading-[1.16] font-bold text-balance sm:mt-2 sm:mb-2 sm:text-4xl sm:leading-tight">
          {post.title}
        </h1>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <PostTypeBadge type={post.type} />

            {showPinnedBadge && post.pinned ? (
              <span className="text-gold-foreground inline-flex items-center gap-1">
                <Pin className="fill-secondary h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-semibold tracking-wide uppercase">Na vrhu</span>
              </span>
            ) : null}

            <time dateTime={toIsoDate(post.publishedAt)} className="text-muted-foreground text-sm">
              {formatDateLong(post.publishedAt)}
            </time>
          </div>
        </div>

        <PostEvents events={post.events} />

        {media.length > 0 ? (
          <PostMediaCarousel
            poster={post.type === "smrtovnica"}
            media={media}
            fallbackAlt={post.title}
          />
        ) : null}

        <div className="bg-border mb-8 h-px" />

        <div
          className="prose prose-stone prose-headings:text-foreground prose-a:text-primary prose-strong:text-foreground prose-blockquote:border-primary/30 prose-blockquote:text-muted-foreground dark:prose-invert dark:prose-a:text-primary text-foreground/90 prose-a:underline-offset-4 prose-blockquote:pl-5 mx-auto max-w-prose min-w-0 leading-[1.8] wrap-anywhere"
          // eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- sanitized on write
          dangerouslySetInnerHTML={{ __html: bodyHtml }}
        />
      </article>
    </>
  );
}

const PostMediaCarousel = ({
  media,
  fallbackAlt,
  poster,
}: {
  poster: boolean;
  media: MediaItem[];
  fallbackAlt: string;
}) => {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  const openLightbox = (index: number, opener: HTMLButtonElement) => {
    openerRef.current = opener;
    setLightboxIndex(index);
  };

  const showPrevious = () => {
    setLightboxIndex((current) => {
      if (current === null) return current;

      return (current === 0 ? media.length : current) - 1;
    });
  };

  const showNext = () => {
    setLightboxIndex((current) => {
      if (current === null) return current;

      return current === media.length - 1 ? 0 : current + 1;
    });
  };

  const renderItem = (item: MediaItem, index: number) =>
    item.kind === "image" ? (
      <ExpandableImage
        image={item.image}
        poster={poster}
        index={index}
        fallbackAlt={fallbackAlt}
        onOpen={openLightbox}
        priority={index === 0}
      />
    ) : (
      <YouTubeFacade
        videoId={item.videoId}
        title={fallbackAlt}
        onExpand={(event) => openLightbox(index, event.currentTarget)}
      />
    );

  return (
    <div className="mb-8">
      {media.length === 1 && media[0] ? (
        renderItem(media[0], 0)
      ) : (
        <Carousel className="w-full">
          <CarouselContent>
            {media.map((item, index) => (
              <CarouselItem key={item.key}>{renderItem(item, index)}</CarouselItem>
            ))}
          </CarouselContent>
          <div className="mt-3 flex justify-center gap-3">
            <CarouselPrevious />
            <CarouselNext />
          </div>
        </Carousel>
      )}

      {lightboxIndex === null ? null : (
        <MediaLightbox
          media={media}
          activeIndex={lightboxIndex}
          fallbackAlt={fallbackAlt}
          openerRef={openerRef}
          onClose={() => setLightboxIndex(null)}
          onPrevious={showPrevious}
          onNext={showNext}
        />
      )}
    </div>
  );
};

function ExpandableImage({
  image,
  poster,
  index,
  fallbackAlt,
  onOpen,
  priority = false,
}: {
  image: PostImage;
  poster: boolean;
  index: number;
  fallbackAlt: string;
  onOpen: (index: number, opener: HTMLButtonElement) => void;
  priority?: boolean;
}) {
  const label = image.altText
    ? `Otvori sliku ${index + 1}: ${image.altText}`
    : `Otvori sliku ${index + 1} preko cijelog ekrana`;

  return (
    <button
      type="button"
      aria-label={label}
      onClick={(event) => onOpen(index, event.currentTarget)}
      className="focus-visible:ring-ring group relative block w-full cursor-zoom-in overflow-hidden rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
    >
      <ViewTransition
        name={poster ? "auto" : `post-photo-${image.id}`}
        default="none"
        share={poster ? "none" : "post-photo"}
      >
        <img
          src={postImageHref(image.id)}
          alt={formatImageAlt(image, index, fallbackAlt)}
          width={image.width ?? undefined}
          height={image.height ?? undefined}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : undefined}
          className={
            poster
              ? "h-auto w-full rounded-xl object-contain"
              : "aspect-video h-full w-full rounded-xl object-cover transition-transform duration-300 ease-out group-hover:scale-[1.015] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          }
        />
      </ViewTransition>
      <span
        aria-hidden="true"
        className="bg-background/90 text-foreground ring-border/60 absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium opacity-0 shadow-sm ring-1 backdrop-blur-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
      >
        <Maximize2 className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Otvori sliku</span>
      </span>
    </button>
  );
}
